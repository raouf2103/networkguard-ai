
# NetworkGuard AI - Complete Start Guide

## 📋 Prerequisites
1. Docker Desktop is installed and running
2. Python 3.11+ is installed
3. PowerShell (or Terminal) is running **as Administrator**

---

## 🚀 Step 1: Start the Docker Containers
```powershell
cd "C:\Users\NANI TECH\Desktop\networkguard-ai"
docker-compose up -d
```
- Wait 1-2 minutes for all containers to be healthy!

---

## 🛰️ Step 2: Run the Unified Agent
```powershell
python unified_agent.py
```
Does both:
1. Discovers real network devices
2. Monitors traffic for threats

---

## 🌐 Step 3: Access the Web App
- HTTP: `http://localhost`
- HTTPS: `https://localhost`

---

## 📊 Step 4: Check the App!
- **Devices**: Stable network devices
- **Menaces**: Detected threats
- **Network Agent**: Agent status

---

## 🧪 Step 5: Test DDoS Detection (SAFE!)
```powershell
python test_safe_ddos.py
```
Check the **Menaces** page!

---

## 🛑 How to Stop Everything
1. Press `Ctrl+C` in the unified agent window
2. `docker-compose down`

---

## 📦 Package Agent as EXE
1. Install PyInstaller: `python -m pip install pyinstaller`
2. Build: `pyinstaller --onefile --console --name "NetworkGuard-Agent" unified_agent.py`
3. EXE is in `dist` folder!
