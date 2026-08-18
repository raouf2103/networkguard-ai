
# NetworkGuard AI - Complete Start Guide

---

## 🌩️ PART A: CLOUD DEPLOYMENT (Production for Real Companies)
*Uses your FREE GitHub Student Pack - $0 for 2+ years!*

### ✅ Student Pack Tools You Will Use
| Priority | Tool | What You Get | Why It Matters |
|----------|------|--------------|----------------|
| 🔥 | **Microsoft Azure** | $100 free credit (no credit card) | Host backend + Postgres + Redis for ~10 months |
| 🔥 | **Heroku** | $13/mo free for 24 MONTHS | Long-term hosting after Azure credit runs out |
| 🔥 | **Doppler** | Free Team plan forever student | Manage ALL your secrets (no .env chaos!) |
| 🆓 | **Namecheap** | FREE `.me` domain + 1yr SSL | Your real URL like `networkguard-ai.me` |
| 🛡️ | **AstraSecurity** | 6mo free web firewall | Protect your dashboard from hackers |
| 👁️ | **SimpleAnalytics** | 1yr free 100k views/mo | GDPR-friendly usage analytics |
| 📊 | **CodeScene + DeepScan + Codecov** | All free student | Auto code reviews, show code quality in PFE report |
| 🎤 | **SlideCoach** | 40 AI presentation sessions | Practice + perfect your Master 2 defense |

### 🎯 Step 0: TODAY - Activate These 3 Things (5 minutes total)
1. **Activate Azure for Students:** Click Microsoft Azure card → Connect GitHub → get $100 credit → confirm at https://portal.azure.com
2. **Claim your FREE domain:** Click Namecheap → Connect GitHub → register `[YOUR-NAME]-security.me` (whatever is FREE for 1 year)
3. **Activate Doppler:** Go to Doppler website → Sign up with GitHub → connect your raouf2103/networkguard-ai repo

### 🎯 Step 1: Create Azure Database (10 min setup)
1. Go to Azure Portal → **"Azure Database for PostgreSQL flexible server"** → Create
2. Settings (STAY IN FREE CREDIT BUDGET):
   - Resource group: `networkguard-rg`
   - Server name: `ng-db-YOURINITIALS` (e.g., `ng-db-rb`)
   - Region: **France Central** (lowest latency from DZ)
   - Workload: **Development**
   - Compute: **Burstable B1ms** (1 vCore / 2GB / 32GB)
   - Admin login: `ng_admin`
   - Password: generate a strong one, paste into Doppler immediately
3. Networking tab: ☑ Allow Azure services, ☑ Add your current client IP
4. Deploy. When ready → copy full Connection String → paste into Doppler `NETWORKGUARD_DATABASE_URL`

### 🎯 Step 2: Create Azure Redis (5 min)
1. Azure Portal → **Azure Cache for Redis** → Create
2. Settings: same resource group, region France Central, tier **Basic C0 (250MB)**
3. Deploy → when ready → copy Primary connection string → paste into Doppler `NETWORKGUARD_REDIS_URL`

### 🎯 Step 3: Deploy Backend API to Azure App Service (15 min)
1. Azure Portal → **App Service** → Create → Web App
2. Settings:
   - Publish: **Docker Container**, OS: **Linux**, Plan: **B1 Basic**
3. **Deployment Center → Source: GitHub** → authorize Azure → select `raouf2103/networkguard-ai` branch `main` → build provider: App Service Build Service (it will auto use your backend/Dockerfile)
4. **Configuration → Application Settings** → import from Doppler (or paste the key-value pairs manually). Save!
5. Restart the App Service → open URL + `/docs` → Swagger UI appears = SUCCESS!

### 🎯 Step 4: Deploy Frontend
- **Option A (Azure FREE):** Static Web App (create in portal, connect to GitHub repo /frontend folder)
- **Option B (Vercel FREE forever):** Go to Vercel → New project → import repo → `cd frontend; npm run build` will work

### 🎯 Step 5: Install Agent in Real Company
1. Admin logs into the deployed dashboard → Agent page → create Activation Code
2. On company's main server (Windows Server / Linux), run `NetworkGuardAgent.exe` (Admin)
3. Paste backend URL + activation code → ✅ Agent enrolled
4. Done! Threats now appear in dashboard in real-time.

---

## 📋 PART B: LOCAL DEVELOPMENT Prerequisites
1. Docker Desktop is installed and running
2. Python 3.11+ is installed
3. PowerShell (or Terminal) is running **as Administrator**

---

## 🚀 Step 1: Start the Docker Containers
Open PowerShell (as Administrator) and navigate to your project folder:
```powershell
cd "C:\Users\NANI TECH\Desktop\networkguard-ai"
```
Then start all Docker containers:
```powershell
docker-compose up -d
```
- Wait 1-2 minutes for all containers to be healthy!

---

## 🛰️ Step 2: Run the Unified Agent (Device Discovery + Network Monitoring)
In the same PowerShell window (or a new one, as Administrator):
```powershell
python unified_agent.py
```
- This does **both**:
  1. Discovers real network devices
  2. Monitors traffic for threats

### Configuring the Agent (for Enterprise Deployment)
Edit `agent_config.ini` to set custom values:
```ini
[DEFAULT]
BACKEND_URL=http://192.168.1.50:8000
AGENT_KEY=your-custom-agent-key
COMPANY_ID=1
DISCOVERY_INTERVAL=15
SCAN_INTERVAL=5
```

---

## 🌐 Step 3: Access the Web Interface
From any machine on the network, go to:
- HTTP: `http://localhost` (or `http://your-server-ip` for enterprise)
- HTTPS: `https://localhost` (you'll see a security warning, click "Advanced" → "Proceed to localhost")

---

## 📊 Step 4: Check the App!
- **Devices**: Shows your stable network devices (no more changing every minute!)
- **Menaces**: Shows detected threats
- **Network Agent**: Shows agent status

---

## 🧪 Step 5: Test DDoS Detection (SAFE, only your own computer!)
Open a new PowerShell window (as Administrator):
```powershell
cd "C:\Users\NANI TECH\Desktop\networkguard-ai"
python test_safe_ddos.py
```
Then check the **Menaces** page!

---

## 🛑 How to Stop Everything
1. Press `Ctrl+C` in the unified agent window
2. Stop Docker containers:
   ```powershell
   docker-compose down
   ```

---

## 📦 Package Agent as EXE (for Enterprise Deployment)
To turn `unified_agent.py` into a standalone `.exe` (so IT managers don't need Python):
1. Install PyInstaller:
   ```powershell
   python -m pip install pyinstaller
   ```
2. Build the EXE (make sure to include the config file):
   ```powershell
   pyinstaller --onefile --console --add-data "agent_config.ini;." --name "NetworkGuard-Agent" unified_agent.py
   ```
3. The EXE and config file will be in the `dist` folder!

---

# Enterprise Deployment Guide
---

## 🏢 Prerequisites for Enterprise Deployment
1. A server (or VM) for the backend/frontend:
   - OS: Windows, macOS, or Linux
   - Docker + Docker Compose installed
2. A monitoring machine (for the agent):
   - OS: Windows (for EXE) or Linux/macOS
   - Must be on the enterprise network
   - Must have **administrator/root privileges**
   - (Recommended) Connected to a **SPAN/mirror port** on the switch to see *all* network traffic
3. Git installed (to clone the repo)

---

## 🏗️ Step 1: Set Up the Core Infrastructure (Backend, Frontend, DB, Redis)
### 1.1 Clone the Repository
On the server where you'll run the Docker containers:
```bash
git clone https://github.com/raouf2103/networkguard-ai.git
cd networkguard-ai
```

### 1.2 (Optional) Configure Environment Variables
Edit `backend/.env.docker` to set custom passwords, API keys, etc.:
```dotenv
# Example: Change default passwords
POSTGRES_PASSWORD=your-enterprise-secure-password
NETWORKGUARD_AGENT_API_KEY=your-enterprise-agent-api-key
```

### 1.3 Start the Docker Containers
```bash
docker-compose up -d
```
- Wait 1-2 minutes for all containers to be healthy!

---

## 🛰️ Step 2: Deploy the Unified Agent on the Monitoring Machine
### Option A: Use the EXE (Recommended for Non-Technical Staff)
1. Copy the `dist/NetworkGuard-Agent.exe` and `agent_config.ini` to the monitoring machine
2. Edit `agent_config.ini` to point to your enterprise backend:
   ```ini
   [DEFAULT]
   BACKEND_URL=http://your-enterprise-server-ip:8000
   AGENT_KEY=your-enterprise-agent-api-key
   COMPANY_ID=1
   DISCOVERY_INTERVAL=15
   SCAN_INTERVAL=5
   ```
3. Right-click → **Run as Administrator**

### Option B: Run from Source (For Technical Users)
1. On the monitoring machine, clone the repo:
   ```bash
   git clone https://github.com/raouf2103/networkguard-ai.git
   cd networkguard-ai
   ```
2. Install dependencies:
   ```bash
   python -m pip install -r agent_requirements.txt
   ```
3. Edit `agent_config.ini` to point to your enterprise backend
4. Run the agent (as Administrator):
   ```bash
   python unified_agent.py
   ```

---

## 📊 Step 3: Verify It's Working!
1. Check the **Devices** page: You should see all real devices on the enterprise network!
2. Check the **Menaces** page: You'll see detected threats!
3. Check the **Network Agent** page: Shows the agent's status!

---

## 🔍 How It Detects Enterprise Network Data
- **Device Discovery**: Uses ARP scans and ARP cache to find all devices on the local network
- **Traffic Monitoring**: Uses Scapy to capture packets and analyze flows
- **Threat Detection**:
  - DDoS/DoS (high PPS)
  - Port scans
  - Brute-force attacks
  - Malicious ports (4444, 1337, etc.)
  - Uses heuristics + ML model

---

## 🛡️ Best Practices for Enterprise Deployment
1. **Secure the Backend**:
   - Use HTTPS with a valid SSL certificate
   - Restrict access to the backend via firewall rules
   - Use strong passwords for PostgreSQL and Redis
2. **Agent Deployment**:
   - Deploy agents on multiple network segments for full coverage
   - Run agents as a service (so they start automatically on boot)
3. **Data Retention**:
   - Configure PostgreSQL to archive old threat logs
   - Set up regular backups
