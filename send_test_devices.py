
import requests
import json
from datetime import datetime, timedelta

# Test devices with different last seen times
now = datetime.utcnow()
test_devices = [
    {
        "ip": "192.168.1.1",
        "mac_address": "7c:8b:ca:4d:76:81",
        "vendor": "Tp-Link Technologies Co.,Ltd.",
        "os": "Other",
        "os_family": "Other",
        "name": "Tp-Link Technologies Co.,Ltd. Device (192.168.1.1)",
        "last_seen": now.isoformat()  # Just now - online
    },
    {
        "ip": "192.168.1.103",
        "mac_address": "a8:93:4a:11:25:d1",
        "vendor": "Intel Corporate",
        "os": "Windows",
        "os_family": "Windows",
        "name": "Intel Corporate Device (192.168.1.103)",
        "last_seen": now.isoformat()  # Just now - online
    },
    {
        "ip": "192.168.1.100",
        "mac_address": "00:1E:8C:12:34:56",
        "vendor": "Apple, Inc.",
        "os": "Linux/Unix",
        "os_family": "Linux/Unix",
        "name": "Apple, Inc. Device (192.168.1.100)",
        "last_seen": (now - timedelta(minutes=3)).isoformat()  # 3 minutes ago - offline
    },
    {
        "ip": "192.168.1.101",
        "mac_address": "00:18:8B:78:90:AB",
        "vendor": "Dell Inc.",
        "os": "Windows",
        "os_family": "Windows",
        "name": "Dell Inc. Device (192.168.1.101)",
        "last_seen": (now - timedelta(minutes=5)).isoformat()  # 5 minutes ago - offline
    },
    {
        "ip": "192.168.1.102",
        "mac_address": "00:24:BE:CD:EF:12",
        "vendor": "Raspberry Pi Foundation",
        "os": "Linux/Unix",
        "os_family": "Linux/Unix",
        "name": "Raspberry Pi Foundation Device (192.168.1.102)",
        "last_seen": now.isoformat()  # Just now - online
    }
]

# Send to backend's discovery endpoint
url = "http://127.0.0.1:8000/api/devices/discovery"
headers = {
    "Content-Type": "application/json",
    "X-Agent-Key": "_X3NEA1_IoLHaoh2bwNWOGnExOy1OzTLE_Ie1g9BaS8"
}
payload = {
    "company_id": 2,
    "discovered_devices": test_devices
}

response = requests.post(url, data=json.dumps(payload), headers=headers)
print("Response status code:", response.status_code)
print("Response text:", response.text)
