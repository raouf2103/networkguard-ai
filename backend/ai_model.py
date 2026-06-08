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

    def _load_model(self, path):
        if not os.path.isabs(path):
            path = os.path.join(os.path.dirname(__file__), path)
        if not os.path.exists(path):
            logger.warning(f"Aucun modèle trouvé à {path}, démarrage avec heuristique.")
            return
        try:
            with open(path, 'rb') as f:
                data = pickle.load(f)
            self.model = data.get('model')
            self.scaler = data.get('scaler')
            self.feature_names = data.get('feature_names')
            self.model_version = data.get('model_version', 'robust')
            if self.model is None:
                raise ValueError("Modèle absent du package")
            self.is_loaded = True
            logger.info(f"✅ Modèle chargé : {path} (version {self.model_version})")
        except Exception as e:
            logger.error(f"Erreur chargement modèle: {e}")
            self.is_loaded = False

    def _extract_features(self, stats):
        # Vecteur simplifié mais efficace
        return np.array([[
            stats.get("packets_per_second", 0),
            stats.get("active_connections", 0),
            stats.get("cpu_percent", 0),
            stats.get("memory_percent", 0),
            stats.get("bytes_per_second", 0)
        ]])

    def _classify_attack_type(self, stats, proba):
        packets = stats.get("packets_per_second", 0)
        conns = stats.get("active_connections", 0)
        ports = stats.get("ports_used", [80])
        port = ports[0] if ports else 80

        # حدود واقعية لشبكة صغيرة أو جهاز منزلي
        if packets > 10000:
            return "DDoS حقيقي"
        elif packets > 5000:
            return "هجوم DoS محتمل"
        elif conns > 300:
            return "فحص منافذ (Port Scan)"
        elif port in [22, 3389] and conns > 100:
            return "هجوم تخمين كلمات المرور (Brute Force)"
        elif port in [4444, 1337, 31337, 8888]:
            return "اتصال ببرمجية خبيثة (C2)"
        else:
            return "مرور عادي"

    def analyze(self, stats):
        if self.is_loaded and self.model is not None and self.scaler is not None:
            try:
                X = self._extract_features(stats)
                expected_features = getattr(self.scaler, "n_features_in_", X.shape[1])
                if X.shape[1] != expected_features:
                    if not self._feature_mismatch_warned:
                        logger.warning(
                            "Modèle entraîné avec %s features, agent actuel envoie %s features. Fallback heuristique activé.",
                            expected_features,
                            X.shape[1],
                        )
                        self._feature_mismatch_warned = True
                    return self._heuristic_analysis(stats)
                X_scaled = self.scaler.transform(X)
                proba = self.model.predict_proba(X_scaled)[0]
                attack_prob = proba[1] if len(proba) > 1 else proba[0]
                
                if attack_prob > 0.85:
                    threat_level = "critical"
                elif attack_prob > 0.65:
                    threat_level = "warning"
                elif attack_prob > 0.40:
                    threat_level = "info"
                else:
                    threat_level = "safe"
                
                threat_type = self._classify_attack_type(stats, attack_prob)
                confidence = round(attack_prob * 100, 1)
                anomaly_score = round(attack_prob - 0.5, 3)
                
                return {
                    "threat_level": threat_level,
                    "threat_type": threat_type,
                    "confidence": confidence,
                    "anomaly_score": anomaly_score,
                    "risk_score": round(attack_prob * 100, 1),
                    "model_used": f"Stacking Ensemble (v{self.model_version})",
                    "timestamp": datetime.now().isoformat(),
                    "features_analyzed": {
                        "packets_per_second": stats.get("packets_per_second", 0),
                        "active_connections": stats.get("active_connections", 0),
                        "cpu_percent": stats.get("cpu_percent", 0),
                        "memory_percent": stats.get("memory_percent", 0),
                    },
                    "recommendation": self._get_recommendation(threat_level, threat_type, attack_prob)
                }
            except Exception as e:
                logger.warning(f"Fallback heuristique après erreur de prédiction: {e}")
                return self._heuristic_analysis(stats)
        else:
            return self._heuristic_analysis(stats)

    def _get_recommendation(self, level, threat_type, proba):
        if level == "critical":
            return f"🚨 URGENT: {threat_type} (probabilité {proba*100:.0f}%). Bloquer immédiatement l'IP source."
        elif level == "warning":
            return f"⚠️ ATTENTION: {threat_type} suspect. Surveiller le trafic."
        elif level == "info":
            return f"ℹ️ INFO: {threat_type}. Analyser les logs."
        return f"✅ Trafic normal."

    def _heuristic_analysis(self, stats):
        packets = stats.get("packets_per_second", 0)
        conns = stats.get("active_connections", 0)
        port = stats.get("ports_used", [80])[0] if stats.get("ports_used") else 80

        if packets > 10000 or conns > 300:
            level, type = "critical", "DDoS/Flood possible"
        elif packets > 5000 or conns > 150:
            level, type = "warning", "Trafic élevé"
        elif port in [4444, 1337, 31337, 8888]:
            level, type = "critical", "C2 Malware"
        else:
            level, type = "safe", "Normal"
        return {
            "threat_level": level,
            "threat_type": type,
            "confidence": 70.0,
            "anomaly_score": 0.5,
            "risk_score": 75 if level != "safe" else 25,
            "model_used": "Heuristique",
            "timestamp": datetime.now().isoformat(),
            "features_analyzed": {"packets": packets, "connections": conns, "port": port},
            "recommendation": self._get_recommendation(level, type, 0.75 if level != "safe" else 0.25)
        }

# Instance globale
AI_MODEL = NetworkGuardAI()
