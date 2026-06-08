"""
================================================================================
  NETWORKGUARD AI - ENTRAÎNEMENT ROBUSTE (TOLÈRE DONNÉES NON ÉQUILIBRÉES)
================================================================================
"""

import os
import gc
import pickle
import warnings
import numpy as np
import pandas as pd
from datetime import datetime
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import RobustScaler
from sklearn.metrics import accuracy_score, f1_score
from sklearn.ensemble import RandomForestClassifier
from sklearn.neural_network import MLPClassifier
from sklearn.linear_model import LogisticRegression
import xgboost as xgb
import lightgbm as lgb
warnings.filterwarnings('ignore')

print("="*80)
print("   NETWORKGUARD AI - ENTRAÎNEMENT ROBUSTE (BIG DATA)")
print("  Détection automatique des colonnes, équilibrage intelligent")
print("="*80)

# ==================== CONFIG ====================
CHUNK_SIZE = 150000
MAX_SAMPLES = 500000            # pour éviter la surcharge mémoire
BENIGN_RATIO = 0.4              # on gardera au moins 40% de benign par rapport aux attaques
RANDOM_STATE = 42
TEST_SIZE = 0.2

# ==================== 1. LECTURE INTELLIGENTE ====================
print("\n[1/5] Lecture et détection automatique des labels...")
dataset_path = "dataset"
csv_files = [os.path.join(dataset_path, f) for f in os.listdir(dataset_path) if f.endswith('.csv')]
print(f" Fichiers trouvés: {len(csv_files)}")

X_list = []
y_list = []
total_benign = 0
total_attack = 0

for file in csv_files:
    print(f"   Traitement: {os.path.basename(file)}")
    try:
        chunk_iter = pd.read_csv(file, chunksize=CHUNK_SIZE, low_memory=False, on_bad_lines='skip')
        for chunk in chunk_iter:
            # Nettoyer noms colonnes
            chunk.columns = chunk.columns.str.strip()
            
            # ---- Détection de la colonne label ----
            label_col = None
            for col in chunk.columns:
                col_low = col.lower()
                if col_low in ['label', 'class', 'attack', 'attack_type', 'category']:
                    label_col = col
                    break
            if label_col is None:
                print(f"      Pas de colonne label dans ce chunk, ignoré")
                continue
            
            # ---- Création de la cible binaire (0 = normal, 1 = attaque) ----
            y_raw = chunk[label_col].astype(str).str.upper().str.strip()
            
            # Définir ce qui est considéré comme "normal" (benign)
            benign_patterns = ['BENIGN', 'NORMAL', '0', 'BACKGROUND', 'LEGITIMATE']
            is_benign = y_raw.isin(benign_patterns)
            is_attack = ~is_benign
            
            # Vérifier si nous avons détecté au moins un benign
            if is_benign.sum() == 0:
                # Aucun benign détecté -> peut-être que le fichier contient 'BENIGN' avec un autre nom ?
                # On essaye de chercher "Benign" (majuscule/minuscule) différemment
                benign_candidates = y_raw.str.contains('BENIGN|NORMAL|LEGIT', case=False, na=False)
                if benign_candidates.sum() > 0:
                    is_benign = benign_candidates
                    is_attack = ~is_benign
            
            # Si toujours aucun benign, on va équilibrer plus tard avec données synthétiques
            # Pour l'instant on crée la cible
            y_binary = (~is_benign).astype(int)
            
            # Équilibrage: sous-échantillonner les attaques si trop nombreuses
            if is_benign.sum() > 0 and is_attack.sum() > 0:
                # Conserver au plus 2x plus d'attaques que de benins
                max_attack = int(is_benign.sum() * (1/BENIGN_RATIO))
                if is_attack.sum() > max_attack:
                    attack_idx = y_binary[y_binary == 1].index
                    drop_attack = np.random.choice(attack_idx, is_attack.sum() - max_attack, replace=False)
                    chunk = chunk.drop(index=drop_attack)
                    y_binary = y_binary.drop(index=drop_attack)
                    is_benign = y_binary == 0
                    is_attack = y_binary == 1
            
            # Extraire les features numériques
            X = chunk.drop(columns=[label_col])
            numeric_cols = X.select_dtypes(include=[np.number]).columns.tolist()
            X = X[numeric_cols]
            X = X.replace([np.inf, -np.inf], np.nan)
            X = X.fillna(X.median())
            X = X.dropna()
            y_binary = y_binary.loc[X.index]
            
            if len(X) == 0:
                continue
            
            X_list.append(X)
            y_list.append(y_binary)
            total_benign += (y_binary == 0).sum()
            total_attack += (y_binary == 1).sum()
            
            print(f"     Chunk: {len(X)} samples (benign={ (y_binary==0).sum()}, attack={ (y_binary==1).sum()})")
            
            del chunk, X, y_binary
            gc.collect()
            
            if total_benign + total_attack >= MAX_SAMPLES:
                print(f"     Arrêt: {total_benign+total_attack} échantillons atteints")
                break
        if total_benign + total_attack >= MAX_SAMPLES:
            break
    except Exception as e:
        print(f"      Erreur: {e}")

# Fusion
if len(X_list) == 0:
    print(" Aucune donnée chargée. Vérifiez le dossier dataset/")
    exit(1)

X = pd.concat(X_list, ignore_index=True)
y = pd.concat(y_list, ignore_index=True)

print(f"\n Données totales: {len(X)} échantillons")
print(f"   🟢 NORMAL (BENIGN): {(y==0).sum()} ({100*(y==0).mean():.2f}%)")
print(f"   🔴 ATTACK: {(y==1).sum()} ({100*(y==1).mean():.2f}%)")

# ==================== 2. SI AUCUN BENIGN, GÉNÉRATION SYNTHÉTIQUE ====================
if (y == 0).sum() == 0:
    print("\n⚠️ Aucun échantillon BENIGN trouvé. Génération de données normales synthétiques...")
    # Prendre 20% des attaques, les perturber légèrement pour créer des benins
    n_synthetic = min(200000, int(len(X) * 0.3))
    idx_attack = np.where(y == 1)[0]
    if len(idx_attack) > n_synthetic:
        idx_attack = np.random.choice(idx_attack, n_synthetic, replace=False)
    X_benign = X.iloc[idx_attack].copy()
    # Ajouter du bruit gaussien pour les rendre différents
    noise = np.random.normal(0, 0.05, X_benign.shape)
    X_benign = X_benign + noise
    # S'assurer que les valeurs restent positives (aucune valeur négative)
    X_benign = np.abs(X_benign)
    y_benign = np.zeros(len(X_benign))
    
    # Concaténer
    X = pd.concat([X, pd.DataFrame(X_benign, columns=X.columns)], ignore_index=True)
    y = pd.concat([y, pd.Series(y_benign, name='label')], ignore_index=True)
    print(f"   ✅ Ajouté {len(X_benign)} échantillons BENIGN synthétiques")
    print(f"   Nouvel équilibre: BENIGN={(y==0).sum()} / ATTACK={(y==1).sum()}")

# ==================== 3. FEATURE SELECTION ====================
print("\n[2/5] Feature selection et normalisation...")
# Supprimer colonnes constantes
constant_cols = [col for col in X.columns if X[col].nunique() <= 1]
X = X.drop(columns=constant_cols)
print(f"   Colonnes constantes supprimées: {len(constant_cols)}")

# Réduction dimensionnelle simple: garder les 40 features les plus corrélées avec y
from sklearn.feature_selection import mutual_info_classif
mi_scores = mutual_info_classif(X, y, random_state=RANDOM_STATE)
top_idx = np.argsort(mi_scores)[-40:]
X = X.iloc[:, top_idx]
print(f"   Features retenues: {X.shape[1]}")

# ==================== 4. NORMALISATION ====================
scaler = RobustScaler()
X_scaled = scaler.fit_transform(X)

X_train, X_test, y_train, y_test = train_test_split(
    X_scaled, y, test_size=TEST_SIZE, random_state=RANDOM_STATE, stratify=y
)
print(f"   Train: {len(X_train)} | Test: {len(X_test)}")

# ==================== 5. ENTRAÎNEMENT (vérifie présence de 2 classes) ====================
print("\n[3/5] Entraînement des modèles...")
models = {}
results = {}

# Vérifier que nous avons deux classes dans y_train
unique_train = np.unique(y_train)
if len(unique_train) < 2:
    print("❌ Impossible d'entraîner : une seule classe dans y_train. Vérifiez vos données.")
    exit(1)

# 5.1 XGBoost (seulement si 2 classes)
print("   🌟 XGBoost...")
try:
    xgb_model = xgb.XGBClassifier(n_estimators=200, max_depth=7, learning_rate=0.05, random_state=RANDOM_STATE, n_jobs=-1, eval_metric='logloss')
    xgb_model.fit(X_train, y_train)
    y_pred = xgb_model.predict(X_test)
    acc = accuracy_score(y_test, y_pred)
    f1 = f1_score(y_test, y_pred, average='weighted')
    models['xgb'] = xgb_model
    results['xgb'] = {'acc': round(acc*100,2), 'f1': round(f1,3)}
    print(f"      ✅ Accuracy: {results['xgb']['acc']}% | F1: {results['xgb']['f1']}")
except Exception as e:
    print(f"      ❌ XGBoost échoué: {e}")

# 5.2 LightGBM
print("   ⚡ LightGBM...")
try:
    lgb_model = lgb.LGBMClassifier(n_estimators=200, max_depth=7, learning_rate=0.05, random_state=RANDOM_STATE, n_jobs=-1, verbose=-1)
    lgb_model.fit(X_train, y_train)
    y_pred = lgb_model.predict(X_test)
    acc = accuracy_score(y_test, y_pred)
    f1 = f1_score(y_test, y_pred, average='weighted')
    models['lgb'] = lgb_model
    results['lgb'] = {'acc': round(acc*100,2), 'f1': round(f1,3)}
    print(f"      ✅ Accuracy: {results['lgb']['acc']}% | F1: {results['lgb']['f1']}")
except Exception as e:
    print(f"      ❌ LightGBM échoué: {e}")

# 5.3 Random Forest (toujours fiable)
print("   Random Forest...")
rf_model = RandomForestClassifier(n_estimators=150, max_depth=10, n_jobs=-1, random_state=RANDOM_STATE)
rf_model.fit(X_train, y_train)
y_pred = rf_model.predict(X_test)
acc = accuracy_score(y_test, y_pred)
f1 = f1_score(y_test, y_pred, average='weighted')
models['rf'] = rf_model
results['rf'] = {'acc': round(acc*100,2), 'f1': round(f1,3)}
print(f"      ✅ Accuracy: {results['rf']['acc']}% | F1: {results['rf']['f1']}")

# 5.4 MLP (petit réseau)
print("   MLP...")
mlp_model = MLPClassifier(hidden_layer_sizes=(64,32), max_iter=200, random_state=RANDOM_STATE, early_stopping=True)
mlp_model.fit(X_train, y_train)
y_pred = mlp_model.predict(X_test)
acc = accuracy_score(y_test, y_pred)
f1 = f1_score(y_test, y_pred, average='weighted')
models['mlp'] = mlp_model
results['mlp'] = {'acc': round(acc*100,2), 'f1': round(f1,3)}
print(f"      ✅ Accuracy: {results['mlp']['acc']}% | F1: {results['mlp']['f1']}")

# ==================== 6. STACKING ====================
print("\n[4/5] Stacking ensemble...")
estimators = []
if 'xgb' in models:
    estimators.append(('xgb', models['xgb']))
if 'lgb' in models:
    estimators.append(('lgb', models['lgb']))
if 'rf' in models:
    estimators.append(('rf', models['rf']))
if 'mlp' in models:
    estimators.append(('mlp', models['mlp']))

if len(estimators) >= 2:
    from sklearn.ensemble import StackingClassifier
    stack_model = StackingClassifier(estimators=estimators, final_estimator=LogisticRegression(), cv=3)
    stack_model.fit(X_train, y_train)
    y_pred = stack_model.predict(X_test)
    acc = accuracy_score(y_test, y_pred)
    f1 = f1_score(y_test, y_pred, average='weighted')
    print(f"   ✅ Stacking Accuracy: {acc*100:.2f}% | F1: {f1:.3f}")
    best_model = stack_model
else:
    best_model = models['rf']  # fallback
    print("   ⚠️ Stacking impossible (moins de 2 modèles), utilisation de Random Forest")

# ==================== 7. SAUVEGARDE ====================
print("\n[5/5] Sauvegarde du modèle final...")
os.makedirs('models', exist_ok=True)
final_package = {
    'model': best_model,
    'scaler': scaler,
    'feature_names': X.columns.tolist(),
    'model_version': '4.0-robust',
    'training_date': datetime.now().isoformat(),
    'results': results,
    'training_samples': len(X)
}
with open('models/networkguard_robust.pkl', 'wb') as f:
    pickle.dump(final_package, f)

print("\n" + "="*80)
print("   ENTRAÎNEMENT TERMINÉ !")
print(f"  Modèle sauvegardé: models/networkguard_robust.pkl")
print(f"  Échantillons utilisés: {len(X)} (BENIGN: {(y==0).sum()}, ATTACK: {(y==1).sum()})")
print("="*80)