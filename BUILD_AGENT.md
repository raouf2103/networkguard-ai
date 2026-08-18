
# NetworkGuard AI - Agent Build Guide

## Overview

This guide will help you build standalone executables for NetworkGuard AI agent on Windows, macOS, and Linux.

## Prerequisites

- Python 3.9+ installed
- Pip (Python package manager)

## Build Instructions

### Windows

1. Open PowerShell as Administrator
2. Navigate to project directory:
   ```powershell
   cd C:\path\to\networkguard-ai
   ```
3. Run build script:
   ```powershell
   python build_agent.py
   ```

**Or use the PowerShell build script:**

```powershell
cd backend\scripts
.\build_agent_exe.ps1
```

### macOS

1. Open Terminal
2. Navigate to project directory:
   ```bash
   cd /path/to/networkguard-ai
   ```
3. Install requirements:
   ```bash
   pip install -r agent_requirements.txt
   ```
4. Build with PyInstaller:
   ```bash
   python -m PyInstaller --onefile --name=networkguard-agent standalone_agent.py
   ```

### Linux

1. Open Terminal
2. Navigate to project directory:
   ```bash
   cd /path/to/networkguard-ai
   ```
3. Install requirements:
   ```bash
   pip install -r agent_requirements.txt
   ```
4. Build with PyInstaller:
   ```bash
   python -m PyInstaller --onefile --name=networkguard-agent standalone_agent.py
   ```

## Using the Agent

### First Run

1. Run the executable as Administrator/root (required for packet sniffing)
2. Enter your NetworkGuard backend URL (default: http://127.0.0.1:8000)
3. Enter your activation key (get from the NetworkGuard dashboard under "Agent Enrollment")
4. That's it! The agent will automatically start device discovery and network monitoring!

### Configuration

The agent stores configuration in:
- Windows: `%APPDATA%\NetworkGuard\agent.ini`
- macOS: `~/Library/Application Support/NetworkGuard/agent.ini`
- Linux: `~/.config/networkguard/agent.ini`

### Default Settings

```ini
[DEFAULT]
BACKEND_URL = http://127.0.0.1:8000
AGENT_KEY = <your-agent-key>
COMPANY_ID = 1
DISCOVERY_INTERVAL = 15
SCAN_INTERVAL = 5
```

## Important Notes

- **Windows:** The agent must be run as Administrator to capture packets
- **macOS/Linux:** The agent must be run with sudo to capture packets
- The agent will communicate with your NetworkGuard server via HTTP/HTTPS
- All device and threat data is stored in your NetworkGuard database

## Troubleshooting

### Agent won't start

- Make sure you're running as Administrator/root
- Check if Python 3.9+ is installed
- Verify the activation key is correct

### Can't connect to backend

- Make sure the NetworkGuard server is running
- Verify the backend URL is correct
- Check firewall settings

### No devices found

- Check your network settings
- Verify the agent is on the correct network subnet
- Try restarting the agent

## Support

For more help, visit the NetworkGuard AI documentation or contact support.
