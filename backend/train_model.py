"""
NetworkGuard AI — Script d'Entraînement (version corrigée)
Gère : labels insensibles à la casse, lecture par chunks, gros fichiers CSV
"""

import os, sys, time, pickle, argparse, warnings
import numpy as np
import pandas as pd
warnings.filterwarnings("ignore")

# ── Features attendues par ai_model.py ────────────────────────────────────────
SELECTED_FEATURES = [
    'Flow Duration', 'Tot Fwd Pkts', 'Tot Bwd Pkts',
    'TotLen Fwd Pkts', 'TotLen Bwd Pkts',
    'Fwd Pkt Len Max', 'Fwd Pkt Len Min', 'Fwd Pkt Len Mean',
    'Bwd Pkt Len Max', 'Bwd Pkt Len Min', 'Bwd Pkt Len Mean',
    'Flow Byts/s', 'Flow Pkts/s',
    'FIN Flag Cnt', 'SYN Flag Cnt', 'RST Flag Cnt',
    'PSH Flag Cnt', 'ACK Flag Cnt', 'URG Flag Cnt',
    'Down/Up Ratio', 'Init Fwd Win Byts', 'Init Bwd Win Byts',
]

# Mapping colonnes CICIDS2017 → noms internes (toutes variantes connues)
COLUMN_VARIANTS = {
    'Flow Duration':    ['Flow Duration', 'flow_duration'],
    'Tot Fwd Pkts':     ['Tot Fwd Pkts', 'Total Fwd Packets'],
    'Tot Bwd Pkts':     ['Tot Bwd Pkts', 'Total Backward Packets'],
    'TotLen Fwd Pkts':  ['TotLen Fwd Pkts', 'Total Length of Fwd Packets'],
    'TotLen Bwd Pkts':  ['TotLen Bwd Pkts', 'Total Length of Bwd Packets'],
    'Fwd Pkt Len Max':  ['Fwd Pkt Len Max', 'Fwd Packet Length Max'],
    'Fwd Pkt Len Min':  ['Fwd Pkt Len Min', 'Fwd Packet Length Min'],
    'Fwd Pkt Len Mean': ['Fwd Pkt Len Mean', 'Fwd Packet Length Mean'],
    'Bwd Pkt Len Max':  ['Bwd Pkt Len Max', 'Bwd Packet Length Max'],
    'Bwd Pkt Len Min':  ['Bwd Pkt Len Min', 'Bwd Packet Length Min'],
    'Bwd Pkt Len Mean': ['Bwd Pkt Len Mean', 'Bwd Packet Length Mean'],
    'Flow Byts/s':      ['Flow Byts/s', 'Flow Bytes/s', 'FlowByts/s'],
    'Flow Pkts/s':      ['Flow Pkts/s', 'Flow Packets/s'],
    'FIN Flag Cnt':     ['FIN Flag Cnt', 'FIN Flag Count'],
    'SYN Flag Cnt':     ['SYN Flag Cnt', 'SYN Flag Count'],
    'RST Flag Cnt':     ['RST Flag Cnt', 'RST Flag Count'],
    'PSH Flag Cnt':     ['PSH Flag Cnt', 'PSH Flag Count'],
    'ACK Flag Cnt':     ['ACK Flag Cnt', 'ACK Flag Count'],
    'URG Flag Cnt':     ['URG Flag Cnt', 'URG Flag Count'],
    'Down/Up Ratio':    ['Down/Up Ratio'],
    'Init Fwd Win Byts':['Init Fwd Win Byts', 'Init_Win_bytes_forward'],
    'Init Bwd Win Byts':['Init Bwd Win Byts', 'Init_Win_bytes_backward'],
}

# Labels normaux (insensible à la casse)
NORMAL_LABELS = {'benign', 'normal', 'background'}


def label_to_binary(label: str) -> int:
    """0 = normal, 1 = attaque — insensible à la casse."""
    return 0 if str(label).strip().lower() in NORMAL_LABELS else 1


def build_col_map(csv_columns: list) -> dict:
    """Construit le mapping colonne CSV → nom interne."""
    col_set = set(csv_columns)
    mapping = {}
    missing = []
    for internal, variants in COLUMN_VARIANTS.items():
        found = next((v for v in variants if v in col_set), None)
        if found:
            mapping[internal] = found
        else:
            missing.append(internal)
            mapping[internal] = None
    return mapping, missing


def find_label_col(columns: list) -> str:
    for c in columns:
        if c.strip().lower() == 'label':
            return c
    return None


def load_csv_chunked(filepath: str, chunksize: int = 200_000) -> pd.DataFrame:
    """Lit un gros CSV par chunks pour éviter l'OOM."""
    print(f"   Lecture par chunks de {chunksize:,} lignes...")
    chunks = []
    total = 0
    col_map = None
    label_col = None

    for i, chunk in enumerate(pd.read_csv(
        filepath,
        chunksize=chunksize,
        low_memory=True,
        encoding='utf-8',
        on_bad_lines='skip',
    )):
        chunk.columns = chunk.columns.str.strip()

        if col_map is None:
            col_map, missing = build_col_map(list(chunk.columns))
            label_col = find_label_col(list(chunk.columns))
            if label_col is None:
                raise ValueError("Colonne 'Label' introuvable.")

        # Extraire seulement les colonnes nécessaires
        needed_csv_cols = [v for v in col_map.values() if v is not None]
        needed_csv_cols.append(label_col)
        chunk = chunk[needed_csv_cols].copy()

        # Renommer → noms internes
        rename = {v: k for k, v in col_map.items() if v is not None}
        chunk.rename(columns=rename, inplace=True)

        # Ajouter features manquantes à 0
        for feat in SELECTED_FEATURES:
            if feat not in chunk.columns:
                chunk[feat] = 0.0

        # Label binaire
        chunk['__label__'] = chunk[label_col].apply(label_to_binary)
        chunk = chunk[SELECTED_FEATURES + ['__label__']]

        chunks.append(chunk)
        total += len(chunk)
        print(f"   Chunk {i+1}: {total:,} lignes lues...", end='\r')

    print()
    return pd.concat(chunks, ignore_index=True)


def load_dataset(dataset_path: str) -> pd.DataFrame:
    csv_files = []
    if os.path.isfile(dataset_path):
        csv_files = [dataset_path]
    else:
        for root, _, files in os.walk(dataset_path):
            for f in sorted(files):
                if f.lower().endswith('.csv'):
                    csv_files.append(os.path.join(root, f))

    if not csv_files:
        print(f"❌ Aucun CSV dans : {dataset_path}")
        sys.exit(1)

    print(f"\n📂 {len(csv_files)} fichier(s) CSV :")
    dfs = []
    for fpath in csv_files:
        fname = os.path.basename(fpath)
        size_gb = os.path.getsize(fpath) / 1e9
        print(f"   → {fname} ({size_gb:.1f} GB)", end=" ", flush=True)
        try:
            df = load_csv_chunked(fpath)
            print(f"✅ {len(df):,} lignes")
            dfs.append(df)
        except KeyboardInterrupt:
            print("\n⚠️  Interrompu par l'utilisateur — utilisation des données déjà chargées.")
            break
        except Exception as e:
            print(f"⚠️  Ignoré ({e})")

    if not dfs:
        print("❌ Aucune donnée chargée.")
        sys.exit(1)

    combined = pd.concat(dfs, ignore_index=True)
    print(f"\n✅ Total : {len(combined):,} lignes")
    return combined


def preprocess(df: pd.DataFrame):
    print("\n🔧 Prétraitement...")

    y = df['__label__'].values
    X_df = df[SELECTED_FEATURES].copy()

    # Nettoyage
    X_df = X_df.astype(float)
    X_df.replace([np.inf, -np.inf], np.nan, inplace=True)
    X_df.fillna(X_df.median(), inplace=True)
    for col in X_df.columns:
        cap = X_df[col].quantile(0.999)
        if cap > 0:
            X_df[col] = X_df[col].clip(upper=cap)

    n0, n1 = (y == 0).sum(), (y == 1).sum()
    print(f"   Normaux (0)  : {n0:,} ({n0/len(y)*100:.1f}%)")
    print(f"   Attaques (1) : {n1:,} ({n1/len(y)*100:.1f}%)")

    if n0 == 0 or n1 == 0:
        print("❌ ERREUR : Une seule classe détectée !")
        print("   Vérifiez que le dataset contient 'Benign' ET des attaques.")
        sys.exit(1)

    return X_df.values, y


def train(X, y, output_path: str):
    from sklearn.ensemble import RandomForestClassifier
    from sklearn.preprocessing import StandardScaler
    from sklearn.model_selection import train_test_split
    from sklearn.metrics import (
        classification_report, confusion_matrix,
        accuracy_score, precision_score, recall_score, f1_score
    )

    print("\n" + "="*60)
    print("  🤖 ENTRAÎNEMENT RANDOM FOREST")
    print("="*60)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, random_state=42, stratify=y
    )
    print(f"   Train : {len(X_train):,} | Test : {len(X_test):,}")

    scaler = StandardScaler()
    X_train_s = scaler.fit_transform(X_train)
    X_test_s  = scaler.transform(X_test)

    print("\n🌲 Entraînement en cours...")
    t0 = time.time()
    model = RandomForestClassifier(
        n_estimators=200, max_depth=25,
        min_samples_split=5, min_samples_leaf=2,
        max_features='sqrt', class_weight='balanced',
        random_state=42, n_jobs=-1, verbose=1,
    )
    model.fit(X_train_s, y_train)
    print(f"✅ Terminé en {time.time()-t0:.1f}s")

    y_pred = model.predict(X_test_s)
    acc  = accuracy_score(y_test, y_pred)
    prec = precision_score(y_test, y_pred, zero_division=0)
    rec  = recall_score(y_test, y_pred, zero_division=0)
    f1   = f1_score(y_test, y_pred, zero_division=0)

    print(f"\n  Accuracy  : {acc*100:.2f}%")
    print(f"  Precision : {prec*100:.2f}%")
    print(f"  Recall    : {rec*100:.2f}%")
    print(f"  F1-Score  : {f1*100:.2f}%")

    classes_present = sorted(set(y_test))
    names = [n for i, n in enumerate(["Normal (0)", "Attaque (1)"]) if i in classes_present]
    print("\n" + classification_report(y_test, y_pred, target_names=names, zero_division=0))

    cm = confusion_matrix(y_test, y_pred)
    if cm.shape == (2, 2):
        tn, fp, fn, tp = cm.ravel()
        print(f"  TN={tn:,}  FP={fp:,}  FN={fn:,}  TP={tp:,}")

    print("\n  🔍 Top 10 features :")
    fi = sorted(zip(SELECTED_FEATURES, model.feature_importances_), key=lambda x: x[1], reverse=True)
    for name, score in fi[:10]:
        print(f"    {name:<22} {score*100:5.1f}%  {'█'*int(score*150)}")

    os.makedirs(os.path.dirname(output_path) if os.path.dirname(output_path) else '.', exist_ok=True)
    pkg = {
        'model': model, 'scaler': scaler,
        'feature_names': SELECTED_FEATURES,
        'model_version': '4.0-robust',
        'metrics': {'accuracy': round(acc,4), 'precision': round(prec,4),
                    'recall': round(rec,4), 'f1_score': round(f1,4)},
        'dataset': 'CICIDS2017',
    }
    with open(output_path, 'wb') as f:
        pickle.dump(pkg, f, protocol=4)

    size_mb = os.path.getsize(output_path) / 1e6
    print(f"""
╔══════════════════════════════════════════╗
║   ✅ MODÈLE SAUVEGARDÉ AVEC SUCCÈS      ║
║   Accuracy  : {acc*100:6.2f}%                  ║
║   F1-Score  : {f1*100:6.2f}%                  ║
║   Taille    : {size_mb:6.1f} MB                ║
║   Fichier   : {os.path.basename(output_path):<26} ║
╚══════════════════════════════════════════╝
""")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dataset', default='./dataset')
    ap.add_argument('--output',  default='./models/networkguard_robust.pkl')
    ap.add_argument('--sample',  type=float, default=1.0)
    ap.add_argument('--file',    default=None, help='Fichier CSV spécifique à utiliser')
    args = ap.parse_args()

    print("""
╔══════════════════════════════════════════════╗
║  NetworkGuard AI — Entraînement du Modèle   ║
╚══════════════════════════════════════════════╝
""")

    target = args.file if args.file else args.dataset
    df = load_dataset(target)

    if args.sample < 1.0:
        df = df.sample(frac=args.sample, random_state=42).reset_index(drop=True)
        print(f"⚡ Échantillon : {len(df):,} lignes ({args.sample*100:.0f}%)")

    print(f"\n📊 Distribution des labels :")
    vc = df['__label__'].value_counts()
    for v, c in vc.items():
        print(f"   {'Normal' if v==0 else 'Attaque'} ({v}) : {c:,} ({c/len(df)*100:.1f}%)")

    X, y = preprocess(df)
    train(X, y, args.output)


if __name__ == '__main__':
    main()