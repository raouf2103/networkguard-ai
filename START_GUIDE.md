
# NetworkGuard AI - Complete Start Guide

---

## 📋 Prerequisites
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
