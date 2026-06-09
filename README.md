# 🛡️ NetworkGuard AI

<div align="center">

**Plateforme SaaS de Cybersécurité Intelligente pour PME**

*Surveillance réseau en temps réel · Détection de menaces par IA · Multi-entreprises*

---

![Version](https://img.shields.io/badge/version-1.0.0-00ff88?style=flat-square)
![Python](https://img.shields.io/badge/Python-3.11-blue?style=flat-square)
![React](https://img.shields.io/badge/React-18-61dafb?style=flat-square)
![License](https://img.shields.io/badge/license-Private-red?style=flat-square)
![PFE](https://img.shields.io/badge/PFE-Master%202-orange?style=flat-square)

</div>

---

## 📋 Table des Matières

- [À propos](#-à-propos)
- [Architecture](#-architecture)
- [Technologies](#-technologies)
- [Installation](#-installation)
- [Comptes de démonstration](#-comptes-de-démonstration)
- [Structure du projet](#-structure-du-projet)
- [Checklist Production](#-checklist-production)

---

## 🎯 À propos

**NetworkGuard AI** est une plateforme SaaS de cybersécurité conçue spécifiquement pour les PME algériennes. Elle permet de surveiller les réseaux en temps réel, détecter automatiquement les menaces grâce à l'Intelligence Artificielle, et gérer plusieurs entreprises depuis une seule interface.

### Problème résolu
Plus de **800 000 PME** en Algérie n'ont pas accès à des solutions de sécurité réseau — trop chères (Cisco, Fortinet) ou trop complexes. NetworkGuard AI propose une alternative **locale, abordable et intelligente**.

### Fonctionnalités principales

| Fonctionnalité | Description |
|----------------|-------------|
| 🔍 **Surveillance temps réel** | Monitoring continu du trafic réseau |
| 🤖 **Détection IA** | Isolation Forest + LSTM pour détecter les anomalies |
| 🏢 **Multi-entreprises** | Gestion de plusieurs PME depuis un seul tableau de bord |
| 👥 **3 niveaux d'accès** | Super Admin · Admin entreprise · Viewer |
| 📊 **Rapports automatiques** | Génération de rapports de sécurité détaillés |
| 🚨 **Alertes intelligentes** | Notifications SMS/Email en temps réel |

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────┐
│                    FRONTEND                          │
│              React.js Dashboard                      │
│         (Login · Dashboard · Menaces · IA)           │
└──────────────────────┬──────────────────────────────┘
                       │ HTTP / REST API
┌──────────────────────▼──────────────────────────────┐
│                    BACKEND                           │
│               FastAPI (Python)                       │
│      Auth · Routes · Business Logic · Security       │
└──────┬───────────────┬───────────────┬──────────────┘
       │               │               │
┌──────▼──────┐ ┌──────▼──────┐ ┌─────▼──────────────┐
│  SQLite DB  │ │  AI Engine  │ │   Network Agent     │
│  (données)  │ │(Iso.Forest) │ │  (collecte trafic)  │
└─────────────┘ └─────────────┘ └────────────────────┘
```

---

## 🛠️ Technologies

### Backend
- **Python 3.11** · **FastAPI** · **SQLAlchemy** · **SQLite**
- **Scikit-learn** (Isolation Forest) · **Keras/LSTM**
- **JWT Authentication** · **AES-GCM Encryption**

### Frontend
- **React.js 18** · **Recharts** · **Lucide Icons**
- **Axios** · **React Router**

### Sécurité & Infrastructure
- **Docker** · **Redis** · **mTLS** pour les agents
- **CORS** · **Rate Limiting** · **Input Sanitization**

---

## 🚀 Installation

### Prérequis
- Python 3.11+
- Node.js 18+
- Git

---

### 1️⃣ Cloner le projet

```bash
git clone https://github.com/raouf2103/networkguard-ai.git
cd networkguard-ai
```

---

### 2️⃣ Backend

```bash
cd backend

# Copier la configuration
copy .env.example .env       # Windows
cp .env.example .env         # Mac/Linux

# Installer les dépendances
.\venv\Scripts\pip.exe install -r requirements.txt    # Windows
pip install -r requirements.txt                        # Mac/Linux

# Démarrer le serveur
.\venv\Scripts\uvicorn.exe main:app --reload          # Windows
uvicorn main:app --reload                              # Mac/Linux
```

✅ API disponible sur `http://127.0.0.1:8000`
📚 Documentation API sur `http://127.0.0.1:8000/docs`

---

### 3️⃣ Frontend

```bash
cd frontend

# Copier la configuration
copy .env.example .env       # Windows
cp .env.example .env         # Mac/Linux

# Installer et démarrer
npm install
npm start
```

✅ Application disponible sur `http://localhost:3000`

---

### 4️⃣ Agent Réseau (optionnel)

L'agent collecte le trafic réseau réel depuis un poste client.

```bash
cd backend

# Windows
$env:NETWORKGUARD_COMPANY_ID="2"
$env:NETWORKGUARD_AGENT_API_KEY="votre-clé-api"
.\venv\Scripts\python.exe agent.py

# Mac/Linux
NETWORKGUARD_COMPANY_ID=2 python agent.py
```

---

## 👤 Comptes de démonstration

> ⚠️ **Changer ces identifiants avant tout déploiement en production**

| Rôle | Email | Mot de passe | Accès |
|------|-------|--------------|-------|
| **Super Admin** | `admin@networkguard.dz` | `admin123` | Toutes les entreprises |
| **Admin PME** | `manager@pme-alger.dz` | `pme123` | Sa propre entreprise |
| **Viewer** | `it@elshifa.dz` | `clinic123` | Lecture seule |

---

## 📁 Structure du projet

```
networkguard-ai/
├── backend/
│   ├── main.py              # Point d'entrée API
│   ├── database.py          # Modèles SQLite
│   ├── ai_model.py          # Moteur de détection IA
│   ├── agent.py             # Agent de collecte réseau
│   ├── security.py          # Auth JWT + Chiffrement
│   ├── sanitization.py      # Validation des entrées
│   ├── data_privacy.py      # Conformité RGPD
│   ├── requirements.txt     # Dépendances Python
│   └── .env.example         # Variables d'environnement
│
├── frontend/
│   └── src/
│       ├── App.js           # Dashboard principal
│       ├── Login3D.js       # Page de connexion
│       ├── AdminPanel.js    # Panneau d'administration
│       ├── MenacesPage.js   # Gestion des menaces
│       ├── AppareilsPage.js # Gestion des appareils
│       ├── RapportsPage.js  # Rapports de sécurité
│       └── ParametresPage.js # Paramètres
│
└── README.md
```

---

## ✅ Checklist Production

Avant tout déploiement en production, vérifier :

**Sécurité**
- [ ] Définir une clé secrète forte `NETWORKGUARD_SECRET_KEY`
- [ ] Générer des clés RS256 pour JWT
- [ ] Générer une clé AES-GCM 32 bytes pour le chiffrement
- [ ] Changer tous les mots de passe de démonstration
- [ ] Activer HTTPS uniquement

**Infrastructure**
- [ ] Configurer Redis `NETWORKGUARD_REDIS_URL`
- [ ] Remplacer SQLite par PostgreSQL
- [ ] Restreindre CORS aux domaines autorisés
- [ ] Activer `NETWORKGUARD_COOKIE_SECURE=true`

**Agent**
- [ ] Définir `NETWORKGUARD_AGENT_API_KEY` privée
- [ ] Utiliser `NETWORKGUARD_AGENT_API_KEY_HASH` en production
- [ ] Configurer mTLS : `python scripts/run_mtls.py`

---

## 📄 Licence

Projet académique — **Master 2 Réseaux & Télécommunications**
Université M'Hamed Bougara — Boumerdès · 2025/2026

**Étudiant :** BOUALEM Abderaouf

---

<div align="center">
  <strong>NetworkGuard AI</strong> · Smarter Networks. Stronger Futures.
</div>
</div>
