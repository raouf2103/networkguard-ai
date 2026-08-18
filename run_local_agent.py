
import os
import sys
import json
from pathlib import Path
import requests
from dotenv import load_dotenv

# Load the agent code
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/backend')
from agent import NetworkAgent

def main():
    print("Starting NetworkGuard Local Agent...")
    load_dotenv()
    
    # Create and enroll the agent
    agent = NetworkAgent()
    agent.ensure_enrolled()
    
    # Run discovery once
    devices = agent.discover_devices()
    if devices:
        print(f"\nDiscovered {len(devices)} devices. Sending to backend...")
        result = agent.send_discovery_results(devices)
        if result:
            print("Successfully sent discovery results!")
        else:
            print("Failed to send discovery results.")
    
    # Now run a single scan
    print("\nRunning network scan...")
    agent.scan_once()

if __name__ == "__main__":
    main()
