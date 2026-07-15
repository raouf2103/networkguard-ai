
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
print("Login response status:", login_response.status_code)
print("Login response:", login_response.json())

# Now, get all dashboard endpoints
endpoints = ["/api/stats", "/api/traffic", "/api/alerts", "/api/devices", "/api/threats/history", "/api/agent/realtime"]
for endpoint in endpoints:
    response = session.get(f"{BASE_URL}{endpoint}")
    print(f"\n{endpoint} response status:", response.status_code)
    print(f"{endpoint} response:", json.dumps(response.json(), indent=2))
