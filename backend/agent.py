import psutil
import socket
import time
import requests
import os
from datetime import datetime
from dotenv import load_dotenv
from security import encrypt_payload_aes_gcm

load_dotenv()

API_URL = os.getenv("NETWORKGUARD_API_URL", "http://127.0.0.1:8000")
AGENT_VERSION = "1.0.0"
SCAN_INTERVAL = int(os.getenv("NETWORKGUARD_SCAN_INTERVAL", "10"))
AGENT_API_KEY = os.getenv("NETWORKGUARD_AGENT_API_KEY", "")
ENCRYPT_AGENT_PAYLOAD = os.getenv("NETWORKGUARD_ENCRYPT_AGENT_PAYLOAD", "false").lower() == "true"

# ⚠️ قم بتغيير هذا الرقم حسب الشركة التي ينتمي إليها هذا الـ Agent
# مثلاً: PME Alger = 2, Clinique El Shifa = 3, إلخ.
COMPANY_ID = int(os.getenv("NETWORKGUARD_COMPANY_ID", "2"))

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
                if conn.status == 'ESTABLISHED':
                    active.append(conn)
                    if conn.laddr:
                        ports.append(conn.laddr.port)

            cpu = psutil.cpu_percent(interval=1)
            mem = psutil.virtual_memory()

            suspicious = [4444, 1337, 31337, 8888, 6666, 9999, 12345, 54321]
            found_suspicious = [p for p in ports if p in suspicious]

            if packets > 100000:
                print(f"   ⚠️ Ignoring unrealistic packet spike ({packets} pkt/s)")
                return None

            return {
                "timestamp": datetime.now().isoformat(),
                "hostname": self.hostname,
                "ip": self.ip,
                "company_id": COMPANY_ID,   # ← إضافة معرف الشركة
                "packets_per_second": packets,
                "bytes_sent": bytes_sent,
                "bytes_recv": bytes_recv,
                "active_connections": len(active),
                "ports_used": list(set(ports))[:20],
                "cpu_percent": cpu,
                "memory_percent": mem.percent,
                "suspicious_ports": found_suspicious,
                "agent_version": AGENT_VERSION
            }
        except Exception as e:
            print(f"Error collecting stats: {e}")
            return None

    def send_to_api(self, stats):
        try:
            headers = {"X-Agent-Key": AGENT_API_KEY} if AGENT_API_KEY else {}
            endpoint = "/api/agent/report" if ENCRYPT_AGENT_PAYLOAD else "/api/agent/data"
            payload = encrypt_payload_aes_gcm(stats) if ENCRYPT_AGENT_PAYLOAD else stats
            response = requests.post(
                f"{API_URL}{endpoint}",
                json=payload,
                headers=headers,
                timeout=5
            )
            if response.status_code == 200:
                return response.json()
        except Exception as e:
            print(f"API Error: {e}")
        return None

    def scan_once(self):
        print(f"\n🔍 Scan #{self.scans_done + 1} - {datetime.now().strftime('%H:%M:%S')}")

        stats = self.get_network_stats()
        if not stats:
            return

        print(f"   📊 Paquets/s: {stats['packets_per_second']}")
        print(f"   🔌 Connexions actives: {stats['active_connections']}")
        print(f"   💻 CPU: {stats['cpu_percent']}%")
        print(f"   🧠 RAM: {stats['memory_percent']}%")

        if stats["suspicious_ports"]:
            print(f"   ⚠️ Ports suspects: {stats['suspicious_ports']}")

        analysis = self.send_to_api(stats)

        if analysis:
            level = analysis.get("threat_level", "unknown")
            emoji = "✅" if level == "safe" else "⚠️" if level == "warning" else "🚨"
            print(f"   🤖 IA: {analysis.get('threat_type')} [{emoji} {level.upper()}]")

            if level in ["warning", "critical"]:
                self.threats_detected += 1
                print(f"   💡 Recommandation: {analysis.get('recommendation')}")

        self.scans_done += 1

    def start(self):
        self.running = True
        print("="*60)
        print("  🛡️  NETWORKGUARD AI AGENT v1.0 - Édition Entreprise")
        print("="*60)
        print(f"  Hostname : {self.hostname}")
        print(f"  IP       : {self.ip}")
        print(f"  Company ID: {COMPANY_ID}")
        print(f"  API      : {API_URL}")
        print(f"  Interval : {SCAN_INTERVAL}s")
        print("="*60)
        print("  Agent démarré – surveillance active...")
        print("  Appuyez sur Ctrl+C pour arrêter")
        print("="*60)

        try:
            while self.running:
                self.scan_once()
                print(f"\n  ⏳ Prochain scan dans {SCAN_INTERVAL}s...")
                time.sleep(SCAN_INTERVAL)
        except KeyboardInterrupt:
            self.stop()

    def stop(self):
        self.running = False
        print("\n" + "="*60)
        print(f"  🛑 Agent arrêté")
        print(f"  Scans effectués : {self.scans_done}")
        print(f"  Menaces détectées : {self.threats_detected}")
        print("="*60)


if __name__ == "__main__":
    agent = NetworkAgent()
    agent.start()
