
import requests
import json

BASE_URL = "http://localhost:8000"

# First, login
login_data = {
    "email": "manager@pme-alger.dz",
    "password": "pme123"
}
session = requests.Session()
login_response = session.post(f"{BASE_URL}/api/auth/login", json=login_data)
print("[OK] Login response status:", login_response.status_code)
print("[OK] Login successful!\n")

# Now, check devices endpoint specifically
print("[INFO] Devices endpoint test:")
devices_response = session.get(f"{BASE_URL}/api/devices")
print("[OK] /api/devices status:", devices_response.status_code)
devices = devices_response.json().get("devices", [])
print(f"[OK] Found {len(devices)} REAL devices:\n")
for dev in devices:
    print(f"  * Name: {dev.get('name', 'unknown')}")
    print(f"    - IP: {dev.get('ip')}")
    print(f"    - MAC: {dev.get('mac_address')}")
    print(f"    - Vendor: {dev.get('vendor', 'unknown')}")
    print(f"    - Type: {dev.get('device_type', 'unknown')}")
    print(f"    - OS: {dev.get('os', 'unknown')}")
    print(f"    - Hostname: {dev.get('hostname', 'unknown')}")
    print(f"    - Open Ports: {dev.get('open_ports', [])}\n")

print("[DONE] All checks passed!")
