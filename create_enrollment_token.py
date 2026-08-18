
import requests
import json

# Log in as super admin
url = "http://127.0.0.1:8000/api/auth/login"
data = {
    "email": "admin@networkguard.dz",
    "password": "admin123"
}
headers = {
    "Content-Type": "application/json"
}

response = requests.post(url, data=json.dumps(data), headers=headers)
login_result = response.json()
print("Login successful!")

# Get the CSRF token from cookies
cookies = response.cookies
csrf_token = login_result.get("csrf_token")

# Create an enrollment token for company 2 (PME Alger)
enroll_url = "http://127.0.0.1:8000/api/agent/enrollment-tokens"
enroll_data = {
    "company_id": 2,
    "label": "Local Agent"
}

enroll_headers = {
    "Content-Type": "application/json",
    "X-CSRF-Token": csrf_token
}

enroll_response = requests.post(enroll_url, data=json.dumps(enroll_data), cookies=cookies, headers=enroll_headers)
enroll_json = enroll_response.json()
token = enroll_json.get("enrollment_token")
print("Enrollment token:", token)

# Save the token to .env for the agent
env_path = Path("c:\\Users\\NANI TECH\\Desktop\\networkguard-ai\\backend\\.env")
if env_path.exists():
    with open(env_path, "r") as f:
        env_content = f.read()
else:
    env_content = ""

# Replace or add the token
if "NETWORKGUARD_ENROLLMENT_TOKEN=" in env_content:
    lines = env_content.splitlines()
    new_lines = []
    for line in lines:
        if line.startswith("NETWORKGUARD_ENROLLMENT_TOKEN="):
            new_lines.append(f"NETWORKGUARD_ENROLLMENT_TOKEN={token}")
        else:
            new_lines.append(line)
    env_content = "\n".join(new_lines) + "\n"
else:
    env_content += f"\nNETWORKGUARD_ENROLLMENT_TOKEN={token}\n"

with open(env_path, "w") as f:
    f.write(env_content)

print("Enrollment token saved to backend/.env!")
