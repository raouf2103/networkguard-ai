import json
import os
import socket
import time
from datetime import datetime
from pathlib import Path

import psutil
import requests
from dotenv import load_dotenv
from security import encrypt_payload_aes_gcm

load_dotenv()

API_URL = os.getenv("NETWORKGUARD_API_URL", "http://127.0.0.1:8000")
AGENT_VERSION = "1.1.0"
SCAN_INTERVAL = int(os.getenv("NETWORKGUARD_SCAN_INTERVAL", "10"))
AGENT_API_KEY = os.getenv("NETWORKGUARD_AGENT_API_KEY", "")
ENCRYPT_AGENT_PAYLOAD = os.getenv("NETWORKGUARD_ENCRYPT_AGENT_PAYLOAD", "false").lower() == "true"
ENROLLMENT_TOKEN = os.getenv("NETWORKGUARD_ENROLLMENT_TOKEN", "").strip()
CONFIG_PATH = Path(os.getenv("NETWORKGUARD_AGENT_CONFIG", "agent_config.json"))
LEGACY_ENV_MODE = os.getenv("NETWORKGUARD_AGENT_LEGACY_MODE", "false").lower() == "true"
COMPANY_ID = int(os.getenv("NETWORKGUARD_COMPANY_ID", "0") or "0") if LEGACY_ENV_MODE else 0


def load_agent_config():
    if not CONFIG_PATH.exists():
        return {}
    try:
        return json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
    except (json.JSONDecodeError, OSError):
        return {}


def save_agent_config(config: dict):
    CONFIG_PATH.write_text(json.dumps(config, indent=2), encoding="utf-8")


def enroll_agent(hostname: str, ip: str, enrollment_token: str) -> dict:
    response = requests.post(
        f"{API_URL}/api/agent/enroll",
        json={
            "enrollment_token": enrollment_token,
            "hostname": hostname,
            "ip": ip,
        },
        timeout=15,
    )
    response.raise_for_status()
    return response.json()


class NetworkAgent:
    def __init__(self):
        self.hostname = socket.gethostname()
        try:
            self.ip = socket.gethostbyname(self.hostname)
        except socket.gaierror:
            self.ip = "127.0.0.1"
        self.running = False
        self.threats_detected = 0
        self.scans_done = 0
        self.config = load_agent_config()
        self.company_id = self.config.get("company_id")
        self.agent_api_key = self.config.get("agent_key")
        self.api_url = self.config.get("api_url") or API_URL

        if LEGACY_ENV_MODE:
            self.company_id = self.company_id or COMPANY_ID or None
            self.agent_api_key = self.agent_api_key or AGENT_API_KEY

    def ensure_enrolled(self):
        if self.config.get("agent_key") and self.config.get("company_id"):
            self.company_id = self.config["company_id"]
            self.agent_api_key = self.config["agent_key"]
            self.api_url = self.config.get("api_url") or API_URL
            print(f"وكيل مسجّل مسبقاً — الشركة ID: {self.company_id}")
            return

        if LEGACY_ENV_MODE and self.agent_api_key and self.company_id:
            print("وضع LEGACY: استخدام COMPANY_ID و AGENT_API_KEY من .env")
            return

        token = ENROLLMENT_TOKEN or self.config.get("pending_enrollment_token", "")
        if not token:
            token = input("أدخل رمز تفعيل الوكيل (Enrollment Token): ").strip()

        if not token:
            raise RuntimeError("رمز التفعيل مطلوب. أنشئه من لوحة التحكم → Network Agent.")

        print("جاري تسجيل الوكيل على الخادم...")
        result = enroll_agent(self.hostname, self.ip, token)
        self.company_id = result["company_id"]
        self.agent_api_key = result["agent_key"]
        self.api_url = result.get("api_url") or self.api_url
        save_agent_config({
            "company_id": self.company_id,
            "company_name": result.get("company_name"),
            "agent_key": self.agent_api_key,
            "agent_id": result.get("agent_id"),
            "api_url": self.api_url,
            "enrolled_at": datetime.now().isoformat(),
        })
        print(f"تم التسجيل بنجاح — الشركة: {result.get('company_name')} (ID {self.company_id})")

    def get_network_stats(self):
        try:
            net_io = psutil.net_io_counters()
            connections = psutil.net_connections()
            time.sleep(1)
            net_io2 = psutil.net_io_counters()

            packets = (net_io2.packets_sent - net_io.packets_sent) + (net_io2.packets_recv - net_io.packets_recv)
            bytes_sent = net_io2.bytes_sent - net_io.bytes_sent
            bytes_recv = net_io2.bytes_recv - net_io.bytes_recv

            active = []
            ports = []
            for conn in connections:
                if conn.status == "ESTABLISHED":
                    active.append(conn)
                    if conn.laddr:
                        ports.append(conn.laddr.port)

            cpu = psutil.cpu_percent(interval=1)
            mem = psutil.virtual_memory()

            suspicious = [4444, 1337, 31337, 8888, 6666, 9999, 12345, 54321]
            found_suspicious = [p for p in ports if p in suspicious]

            if packets > 100000:
                print(f"   Ignoring unrealistic packet spike ({packets} pkt/s)")
                return None

            return {
                "timestamp": datetime.now().isoformat(),
                "hostname": self.hostname,
                "ip": self.ip,
                "company_id": self.company_id,
                "packets_per_second": packets,
                "bytes_sent": bytes_sent,
                "bytes_recv": bytes_recv,
                "active_connections": len(active),
                "ports_used": list(set(ports))[:20],
                "cpu_percent": cpu,
                "memory_percent": mem.percent,
                "suspicious_ports": found_suspicious,
                "agent_version": AGENT_VERSION,
            }
        except Exception as e:
            print(f"Error collecting stats: {e}")
            return None

    def send_to_api(self, stats):
        try:
            headers = {"X-Agent-Key": self.agent_api_key} if self.agent_api_key else {}
            endpoint = "/api/agent/report" if ENCRYPT_AGENT_PAYLOAD else "/api/agent/data"
            payload = encrypt_payload_aes_gcm(stats) if ENCRYPT_AGENT_PAYLOAD else stats
            response = requests.post(
                f"{self.api_url}{endpoint}",
                json=payload,
                headers=headers,
                timeout=5,
            )
            if response.status_code == 200:
                return response.json()
        except Exception as e:
            print(f"API Error: {e}")
        return None

    def scan_once(self):
        print(f"\nScan #{self.scans_done + 1} - {datetime.now().strftime('%H:%M:%S')}")

        stats = self.get_network_stats()
        if not stats:
            return

        print(f"   Packets/s: {stats['packets_per_second']}")
        print(f"   Active connections: {stats['active_connections']}")
        print(f"   CPU: {stats['cpu_percent']}%")
        print(f"   RAM: {stats['memory_percent']}%")

        if stats["suspicious_ports"]:
            print(f"   Suspicious ports: {stats['suspicious_ports']}")

        analysis = self.send_to_api(stats)

        if analysis:
            level = analysis.get("threat_level", "unknown")
            emoji = "OK" if level == "safe" else "WARN" if level == "warning" else "ALERT"
            print(f"   AI: {analysis.get('threat_type')} [{emoji} {level.upper()}]")

            if level in ["warning", "critical"]:
                self.threats_detected += 1
                print(f"   Recommendation: {analysis.get('recommendation')}")

        self.scans_done += 1

    def start(self):
        self.ensure_enrolled()
        self.running = True
        print("=" * 60)
        print("  NETWORKGUARD AI AGENT v1.1 - Enterprise Edition")
        print("=" * 60)
        print(f"  Hostname  : {self.hostname}")
        print(f"  IP        : {self.ip}")
        print(f"  Company ID: {self.company_id}")
        print(f"  API       : {self.api_url}")
        print(f"  Interval  : {SCAN_INTERVAL}s")
        print(f"  Config    : {CONFIG_PATH.resolve()}")
        print("=" * 60)
        print("  Agent started — monitoring active...")
        print("  Press Ctrl+C to stop")
        print("=" * 60)

        try:
            while self.running:
                self.scan_once()
                print(f"\n  Next scan in {SCAN_INTERVAL}s...")
                time.sleep(SCAN_INTERVAL)
        except KeyboardInterrupt:
            self.stop()

    def stop(self):
        self.running = False
        print("\n" + "=" * 60)
        print("  Agent stopped")
        print(f"  Scans completed : {self.scans_done}")
        print(f"  Threats detected: {self.threats_detected}")
        print("=" * 60)


if __name__ == "__main__":
    agent = NetworkAgent()
    agent.start()
