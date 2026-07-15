import os
import sys
from pathlib import Path

# Set environment variables for the agent
os.environ["NETWORKGUARD_AGENT_API_KEY"] = "_X3NEA1_IoLHaoh2bwNWOGnExOy1OzTLE_Ie1g9BaS8"
os.environ["NETWORKGUARD_AGENT_LEGACY_MODE"] = "true"
os.environ["NETWORKGUARD_COMPANY_ID"] = "2"
os.environ["NETWORKGUARD_API_URL"] = "http://127.0.0.1:8000"
os.environ["NETWORKGUARD_SCAN_INTERVAL"] = "5"
os.environ["NETWORKGUARD_ENCRYPT_AGENT_PAYLOAD"] = "false"

# Add backend directory to path
sys.path.insert(0, str(Path(__file__).parent / "backend"))

from agent import NetworkAgent

def main():
    print("🚀 Starting NetworkGuard AI Network Monitoring Agent!")
    print("=" * 100)
    
    agent = NetworkAgent()
    agent.ensure_enrolled()
    agent.start()

if __name__ == "__main__":
    main()
