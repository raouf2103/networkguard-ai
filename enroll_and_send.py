
import requests
import json

enroll_url = "http://127.0.0.1:8000/api/agent/enroll"
enroll_data = {
    "hostname": "TestLocalAgent",
    "ip": "192.168.1.103",
    "enrollment_token": "ng_keppu-bF6VtGjwaoGqoBYgGUo6PTBG5b"
}
headers = {
    "Content-Type": "application/json"
}

response = requests.post(enroll_url, data=json.dumps(enroll_data), headers=headers)
enroll_result = response.json()
agent_key = enroll_result.get("agent_key")
company_id = enroll_result.get("company_id")

# Now send the test devices
test_devices = [
    {
        "ip": "192.168.1.1",
        "mac_address": "7c:8b:ca:4d:76:81",
        "vendor": "Tp-Link Technologies Co.,Ltd.",
        "os": "Other",
        "os_family": "Other",
        "name": "Tp-Link Technologies Co.,Ltd. Device (192.168.1.1)"
    },
    {
        "ip": "192.168.1.103",
        "mac_address": "a8:93:4a:11:25:d1",
        "vendor": "Intel Corporate",
        "os": "Windows",
        "os_family": "Windows",
        "name": "Intel Corporate Device (192.168.1.103)"
    },
    {
        "ip": "192.168.1.100",
        "mac_address": "00:1E:8C:12:34:56",
        "vendor": "Apple, Inc.",
        "os": "Linux/Unix",
        "os_family": "Linux/Unix",
        "name": "Apple, Inc. Device (192.168.1.100)"
    },
    {
        "ip": "192.168.1.101",
        "mac_address": "00:18:8B:78:90:AB",
        "vendor": "Dell Inc.",
        "os": "Windows",
        "os_family": "Windows",
        "name": "Dell Inc. Device (192.168.1.101)"
    },
    {
        "ip": "192.168.1.102",
        "mac_address": "00:24:BE:CD:EF:12",
        "vendor": "Raspberry Pi Foundation",
        "os": "Linux/Unix",
        "os_family": "Linux/Unix",
        "name": "Raspberry Pi Foundation Device (192.168.1.102)"
    }
]

url = "http://127.0.0.1:8000/api/devices/discovery"
headers = {
    "Content-Type": "application/json",
    "X-Agent-Key": agent_key
}
payload = {
    "company_id": company_id,
    "discovered_devices": test_devices
}

response = requests.post(url, data=json.dumps(payload), headers=headers)
print("Discovery response status code:", response.status_code)
