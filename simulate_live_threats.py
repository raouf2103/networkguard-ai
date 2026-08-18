import requests
import json
import time
import random
from datetime import datetime

agent_key = "_X3NEA1_IoLHaoh2bwNWOGnExOy1OzTLE_Ie1g9BaS8"
url = "http://127.0.0.1:8000/api/agent/data"
headers = {
    "Content-Type": "application/json",
    "X-Agent-Key": agent_key
}

print("Starting live threat simulation for PME Alger dashboard...")

while True:
    ip = f"192.168.1.{random.randint(100, 110)}"
    port = random.randint(1024, 65535)
    
    # We create a host summary that looks suspicious
    host_summary = {
        "Src IP": ip,
        "Dst Port": port,
        "Packet Count": random.randint(1000, 50000),
        "Flow Count": random.randint(50, 200),
        "Unique Dst IP Count": random.randint(10, 50),
        "Unique Dst Port Count": random.randint(50, 150),
        "Protocol Diversity": random.randint(1, 3),
        "DNS Query Count": random.randint(5, 20),
        "DNS Queries": [],
        "Avg Flow Duration": random.uniform(0.1, 5.0),
        "Min Flow Duration": 0.01,
        "Max Flow Duration": random.uniform(5.0, 10.0),
        "Short Flow Count": random.randint(10, 100),
        "DNS Query Entropy": random.uniform(2.0, 4.0),
        "Avg DNS Query Length": random.uniform(10.0, 20.0),
        "Hostname": f"Device-{ip.split('.')[-1]}"
    }
    
    print(f"Sending host summary for: {ip}")
    
    payload = {
        "company_id": 2,
        "host_summaries": [host_summary]
    }
    
    try:
        r = requests.post(url, json=payload, headers=headers)
        if r.status_code != 200:
            print("Failed:", r.status_code, r.text)
        else:
            print("Success:", r.text)
    except Exception as e:
        print("Error:", e)
        
    time.sleep(3)
