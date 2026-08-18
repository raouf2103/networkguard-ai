import numpy as np
import pickle
import os
from datetime import datetime
import logging

logging.basicConfig(level=logging.INFO, format='[AI] %(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


class NetworkGuardAI:
    def __init__(self, model_path="models/networkguard_robust.pkl", fallback_heuristic=True):
        self.model = None
        self.scaler = None
        self.feature_names = None
        self.model_version = "4.0-robust"
        self.is_loaded = False
        self.fallback_heuristic = fallback_heuristic
        self._feature_mismatch_warned = False
        self._load_model(model_path)

    # ─────────────────────────────────────────────────────────────────────────
    # تحميل النموذج
    # ─────────────────────────────────────────────────────────────────────────
    def _load_model(self, path: str):
        """تحميل نموذج ML من ملف pickle — مع fallback هيوريستيكي إذا لم يُوجد."""
        if not os.path.isabs(path):
            path = os.path.join(os.path.dirname(__file__), path)

        if not os.path.exists(path):
            logger.warning(f"Aucun modèle trouvé à {path} — démarrage en mode heuristique.")
            return

        try:
            with open(path, 'rb') as f:
                data = pickle.load(f)

            self.model        = data.get('model')
            self.scaler       = data.get('scaler')
            self.feature_names = data.get('feature_names')
            self.model_version = data.get('model_version', 'robust')

            if self.model is None:
                raise ValueError("Clé 'model' absente du fichier pickle.")

            self.is_loaded = True
            logger.info(f"✅ Modèle chargé : {path} (version {self.model_version})")

        except Exception as e:
            logger.error(f"Erreur chargement modèle: {e} — fallback heuristique activé.")
            self.is_loaded = False

    # ─────────────────────────────────────────────────────────────────────────
    # استخراج المميزات
    # ─────────────────────────────────────────────────────────────────────────
    def _extract_features(self, flow: dict) -> np.ndarray:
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
        feature_vector = [float(flow.get(feat, 0.0)) for feat in SELECTED_FEATURES]
        return np.array([feature_vector])

    # ─────────────────────────────────────────────────────────────────────────
    # تصنيف نوع الهجوم
    # ─────────────────────────────────────────────────────────────────────────
    def _classify_attack_type(self, flow: dict, proba: float) -> str:
        packets_s = float(flow.get("Flow Pkts/s", 0))
        syn_flags = float(flow.get("SYN Flag Cnt", 0))
        dst_port  = int(flow.get("Dst Port", 80))
        tot_fwd   = float(flow.get("Tot Fwd Pkts", 0))

        if packets_s > 1000:
            return "DDoS Attack"
        if packets_s > 500:
            return "DoS Attack"
        if syn_flags > 50:
            return "Port Scan"
        if dst_port in [22, 3389] and tot_fwd > 20:
            return "Brute Force Attack"
        if dst_port in [4444, 1337, 31337, 8888]:
            return "Malware / C2 Communication"
        return "Suspicious Traffic"

    # ─────────────────────────────────────────────────────────────────────────
    # توصية الأمان
    # ─────────────────────────────────────────────────────────────────────────
    def _get_recommendation(self, threat_level: str, threat_type: str, score: float) -> str:
        if threat_level == "safe":
            return "Aucune action requise — trafic normal."

        if threat_level == "critical":
            if "DDoS" in threat_type or "DoS" in threat_type:
                return "🚨 Bloquer l'IP source immédiatement et activer la protection DDoS."
            if "Port Scan" in threat_type:
                return "🚨 Isoler l'hôte source et vérifier les journaux de connexion."
            if "Brute Force" in threat_type:
                return "🚨 Bloquer l'IP et réinitialiser les mots de passe des comptes ciblés."
            if "Malware" in threat_type or "C2" in threat_type:
                return "🚨 Isoler immédiatement la machine du réseau et lancer un scan antivirus."
            return "🚨 Isoler la source et analyser les journaux réseau en urgence."

        if threat_level == "warning":
            return "⚠️ Surveiller le trafic de près et vérifier les règles du pare-feu."

        if threat_level == "info":
            return "ℹ️ Comportement inhabituel détecté — surveiller sans bloquer."

        return "Surveiller le trafic."

    # ─────────────────────────────────────────────────────────────────────────
    # تحليل هيوريستيكي (fallback بدون نموذج ML)
    # ─────────────────────────────────────────────────────────────────────────
    def _heuristic_analysis(self, flow: dict) -> dict:
        packets_s = float(flow.get("Flow Pkts/s", 0))
        syn_flags = float(flow.get("SYN Flag Cnt", 0))
        rst_flags = float(flow.get("RST Flag Cnt", 0))
        dst_port  = int(flow.get("Dst Port", 80))
        tot_fwd   = float(flow.get("Tot Fwd Pkts", 0))
        bytes_s   = float(flow.get("Flow Byts/s", 0))

        # MUCH higher thresholds to eliminate false positives from normal traffic!
        if packets_s > 50000 or bytes_s > 500000000:  # 50,000 PPS or 500 MB/s for critical
            threat_level, score = "critical", 0.93
        elif packets_s > 20000 or syn_flags > 5000 or rst_flags > 10000:
            threat_level, score = "critical", 0.88
        elif packets_s > 10000 or syn_flags > 2000 or dst_port in [4444, 1337, 31337, 8888]:
            threat_level, score = "warning", 0.72
        elif dst_port in [22, 3389] and tot_fwd > 5000:  # Only flag if >5000 packets to SSH/RDP
            threat_level, score = "warning", 0.66
        elif packets_s > 5000 or syn_flags > 1000:
            threat_level, score = "info", 0.46
        else:
            threat_level, score = "safe", 0.08

        threat_type = "Trafic Normal" if threat_level == "safe" else self._classify_attack_type(flow, score)

        return {
            "threat_level":  threat_level,
            "threat_type":   threat_type,
            "confidence":    round(score * 100, 1),
            "anomaly_score": round(score - 0.5, 3),
            "risk_score":    round(score * 100, 1),
            "model_used":    "Heuristique (modèle ML non chargé)",
            "timestamp":     datetime.now().isoformat(),
            "features_analyzed": {
                "Flow Pkts/s":  packets_s,
                "SYN Flag Cnt": syn_flags,
                "Dst Port":     dst_port,
                "Flow Byts/s":  bytes_s,
            },
            "recommendation": self._get_recommendation(threat_level, threat_type, score),
        }

    # ─────────────────────────────────────────────────────────────────────────
    # الدالة الرئيسية للتحليل
    # ─────────────────────────────────────────────────────────────────────────
    def analyze(self, flow: dict) -> dict:
        """
        تحليل flow شبكي واحد وإرجاع نتيجة التهديد.
        أولاً: تطبيق القواعد الهيوريستيكية (لأشياء واضحة كالأبواب المشبوهة)،
        ثم: تطبيق نموذج ML إذا كان محملاً.
        """
        # Step 1: Always check heuristic rules first (for known suspicious cases)
        heuristic = self._heuristic_analysis(flow)
        
        # If heuristic says it's not safe, use that result
        if heuristic["threat_level"] != "safe":
            return heuristic

        # Step 2: If heuristic says safe, use ML model (if available)
        if self.is_loaded and self.model is not None and self.scaler is not None:
            try:
                X = self._extract_features(flow)
                expected_features = getattr(self.scaler, "n_features_in_", X.shape[1])

                if X.shape[1] != expected_features:
                    if not self._feature_mismatch_warned:
                        logger.warning(
                            "Feature mismatch: modèle=%s, agent=%s — fallback heuristique.",
                            expected_features,
                            X.shape[1],
                        )
                        self._feature_mismatch_warned = True
                    return heuristic  # already have heuristic

                X_scaled    = self.scaler.transform(X)
                proba       = self.model.predict_proba(X_scaled)[0]
                attack_prob = float(proba[1] if len(proba) > 1 else proba[0])

                if attack_prob > 0.85:
                    threat_level = "critical"
                elif attack_prob > 0.65:
                    threat_level = "warning"
                elif attack_prob > 0.40:
                    threat_level = "info"
                else:
                    threat_level = "safe"

                threat_type = (
                    "Trafic Normal"
                    if threat_level == "safe"
                    else self._classify_attack_type(flow, attack_prob)
                )

                return {
                    "threat_level":  threat_level,
                    "threat_type":   threat_type,
                    "confidence":    round(attack_prob * 100, 1),
                    "anomaly_score": round(attack_prob - 0.5, 3),
                    "risk_score":    round(attack_prob * 100, 1),
                    "model_used":    f"Stacking Ensemble (v{self.model_version})",
                    "timestamp":     datetime.now().isoformat(),
                    "features_analyzed": {
                        "Flow Pkts/s":  flow.get("Flow Pkts/s", 0),
                        "Tot Fwd Pkts": flow.get("Tot Fwd Pkts", 0),
                    },
                    "recommendation": self._get_recommendation(threat_level, threat_type, attack_prob),
                }

            except Exception as e:
                logger.warning(f"Erreur prédiction ML ({e}) — fallback heuristique.")

        # Fallback: heuristic if no ML
        return heuristic


# ─────────────────────────────────────────────────────────────────────────────
# Instance globale utilisée par main.py
# ─────────────────────────────────────────────────────────────────────────────
AI_MODEL = NetworkGuardAI()