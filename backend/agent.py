import json
import os
import socket
import time
from datetime import datetime
from pathlib import Path

import psutil
import requests
from dotenv import load_dotenv

# Only import security if we need it
ENCRYPT_AGENT_PAYLOAD = os.getenv("NETWORKGUARD_ENCRYPT_AGENT_PAYLOAD", "false").lower() == "true"
encrypt_payload_aes_gcm = None
if ENCRYPT_AGENT_PAYLOAD:
    from security import encrypt_payload_aes_gcm

load_dotenv()

API_URL = os.getenv("NETWORKGUARD_API_URL", "http://127.0.0.1:8000")
AGENT_VERSION = "1.1.0"
SCAN_INTERVAL = int(os.getenv("NETWORKGUARD_SCAN_INTERVAL", "5"))
AGENT_API_KEY = os.getenv("NETWORKGUARD_AGENT_API_KEY", "")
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
            print(f"Agent already enrolled — Company ID: {self.company_id}")
            return

        if LEGACY_ENV_MODE and self.agent_api_key and self.company_id:
            print("LEGACY mode: Using COMPANY_ID and AGENT_API_KEY from .env")
            return

        token = ENROLLMENT_TOKEN or self.config.get("pending_enrollment_token", "")
        if not token:
            token = input("Enter your agent activation code (Enrollment Token): ").strip()

        if not token:
            raise RuntimeError("Activation code required. Create one from Dashboard → Network Agent.")

        print("Enrolling agent with server...")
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
        print(f"Successfully enrolled — Company: {result.get('company_name')} (ID {self.company_id})")

    def get_network_stats(self):
        try:
            extracted_flows = []
            
            try:
                import scapy.all as scapy
                from collections import defaultdict

                print(f"   [Sniffing traffic for {SCAN_INTERVAL} seconds...]")
                # Sniff only TCP to avoid overhead for now
                packets = scapy.sniff(timeout=SCAN_INTERVAL, filter="tcp")
                
                flows = defaultdict(list)
                for pkt in packets:
                    if pkt.haslayer(scapy.IP) and pkt.haslayer(scapy.TCP):
                        src_ip = pkt[scapy.IP].src
                        dst_ip = pkt[scapy.IP].dst
                        sport = pkt[scapy.TCP].sport
                        dport = pkt[scapy.TCP].dport
                        proto = pkt[scapy.IP].proto
                        
                        flow_key = (src_ip, dst_ip, sport, dport, proto)
                        flows[flow_key].append(pkt)
                
                for (src, dst, sport, dport, proto), flow_pkts in flows.items():
                    if len(flow_pkts) < 2:
                        continue # Ignore noise

                    start_time = float(flow_pkts[0].time)
                    end_time = float(flow_pkts[-1].time)
                    # Cap flow duration to scan interval to avoid unrealistic PPS calculations
                    flow_duration = max((end_time - start_time) * 1e6, 1e6 * 0.1) # at least 0.1 seconds
                    if flow_duration > SCAN_INTERVAL * 1e6:
                        flow_duration = SCAN_INTERVAL * 1e6

                    tot_fwd_pkts = len(flow_pkts)
                    fwd_pkt_lens = [len(p) for p in flow_pkts]
                    
                    fin_cnt = sum(1 for p in flow_pkts if p[scapy.TCP].flags.F)
                    syn_cnt = sum(1 for p in flow_pkts if p[scapy.TCP].flags.S)
                    rst_cnt = sum(1 for p in flow_pkts if p[scapy.TCP].flags.R)
                    psh_cnt = sum(1 for p in flow_pkts if p[scapy.TCP].flags.P)
                    ack_cnt = sum(1 for p in flow_pkts if p[scapy.TCP].flags.A)
                    urg_cnt = sum(1 for p in flow_pkts if p[scapy.TCP].flags.U)
                    
                    duration_s = flow_duration / 1e6
                    flow_byts_s = sum(fwd_pkt_lens) / duration_s
                    flow_pkts_s = tot_fwd_pkts / duration_s
                    
                    extracted_flows.append({
                        "Src IP": src,
                        "Dst IP": dst,
                        "Dst Port": dport,
                        "Flow Duration": flow_duration,
                        "Tot Fwd Pkts": tot_fwd_pkts,
                        "Tot Bwd Pkts": 0,
                        "TotLen Fwd Pkts": sum(fwd_pkt_lens),
                        "TotLen Bwd Pkts": 0,
                        "Fwd Pkt Len Max": max(fwd_pkt_lens),
                        "Fwd Pkt Len Min": min(fwd_pkt_lens),
                        "Fwd Pkt Len Mean": sum(fwd_pkt_lens)/len(fwd_pkt_lens),
                        "Bwd Pkt Len Max": 0,
                        "Bwd Pkt Len Min": 0,
                        "Bwd Pkt Len Mean": 0,
                        "Flow Byts/s": flow_byts_s,
                        "Flow Pkts/s": flow_pkts_s,
                        "FIN Flag Cnt": fin_cnt,
                        "SYN Flag Cnt": syn_cnt,
                        "RST Flag Cnt": rst_cnt,
                        "PSH Flag Cnt": psh_cnt,
                        "ACK Flag Cnt": ack_cnt,
                        "URG Flag Cnt": urg_cnt,
                        "Down/Up Ratio": 0,
                        "Init Fwd Win Byts": flow_pkts[0][scapy.TCP].window,
                        "Init Bwd Win Byts": 0
                    })
            
            except ImportError:
                print("Missing 'scapy' library. Please install it to use real scanning.")
            
            cpu = psutil.cpu_percent()
            mem = psutil.virtual_memory()

            return {
                "timestamp": datetime.now().isoformat(),
                "hostname": self.hostname,
                "ip": self.ip,
                "company_id": self.company_id,
                "cpu_percent": cpu,
                "memory_percent": mem.percent,
                "flows": extracted_flows[:100] # Cap at 100 flows to avoid massive payloads
            }
        except Exception as e:
            print(f"Error collecting advanced stats: {e}")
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

        flows     = stats.get("flows", [])
        cpu       = stats.get("cpu_percent", 0)
        mem       = stats.get("memory_percent", 0)
        total_pkts = sum(f.get("Tot Fwd Pkts", 0) + f.get("Tot Bwd Pkts", 0) for f in flows)
        avg_pkts_s = sum(f.get("Flow Pkts/s", 0) for f in flows) / max(len(flows), 1)
        suspicious = [f for f in flows if f.get("Dst Port") in [4444, 1337, 31337, 8888, 22, 3389]]

        print(f"   Flows captures  : {len(flows)}")
        print(f"   Total packets   : {int(total_pkts)}")
        print(f"   Avg Pkts/s      : {avg_pkts_s:.1f}")
        print(f"   CPU             : {cpu}%  |  RAM : {mem}%")

        if suspicious:
            ports = list({f.get("Dst Port") for f in suspicious})
            print(f"   Suspicious ports: {ports}")

        result = self.send_to_api(stats)

        if result:
            threats_count = result.get("threats_processed", 0)
            if threats_count > 0:
                self.threats_detected += threats_count
                print(f"   Threats detected : {threats_count}")
            else:
                print(f"   No threats detected")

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
                time.sleep(1)  # Short sleep to prevent CPU spin if scapy isn't used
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