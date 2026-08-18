
#!/usr/bin/env python3
import os
import sys
import time
import json
import socket
import platform
import subprocess
from pathlib import Path
from datetime import datetime
from collections import defaultdict
import threading
import requests
import configparser
import psutil

# Fix Unicode output on Windows
if sys.platform == "win32":
    import io
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

# Determine config file path based on OS
def get_config_dir():
    if sys.platform == "win32":
        app_data = os.environ.get("APPDATA")
        config_dir = Path(app_data) / "NetworkGuard"
    elif sys.platform == "darwin":
        config_dir = Path.home() / "Library" / "Application Support" / "NetworkGuard"
    else:
        config_dir = Path.home() / ".config" / "networkguard"
    
    config_dir.mkdir(parents=True, exist_ok=True)
    return config_dir

CONFIG_DIR = get_config_dir()
CONFIG_FILE = CONFIG_DIR / "agent.ini"

# Load or create config
config = configparser.ConfigParser()
if CONFIG_FILE.exists():
    config.read(CONFIG_FILE)
else:
    config["DEFAULT"] = {
        "BACKEND_URL": "http://127.0.0.1:8000",
        "AGENT_KEY": "",
        "COMPANY_ID": "1",
        "DISCOVERY_INTERVAL": "15",
        "SCAN_INTERVAL": "5"
    }
    with open(CONFIG_FILE, "w") as f:
        config.write(f)

# Configuration from file (or defaults)
BACKEND_URL = config.get("DEFAULT", "BACKEND_URL", fallback="http://127.0.0.1:8000")
AGENT_KEY = config.get("DEFAULT", "AGENT_KEY", fallback="")
COMPANY_ID = config.getint("DEFAULT", "COMPANY_ID", fallback=1)
DISCOVERY_INTERVAL = config.getint("DEFAULT", "DISCOVERY_INTERVAL", fallback=15)
SCAN_INTERVAL = config.getint("DEFAULT", "SCAN_INTERVAL", fallback=5)

# Try to import scapy
HAVE_SCAPY = False
try:
    import scapy.all as scapy
    from scapy.all import ARP, Ether, srp, IP, ICMP, sr1, TCP
    HAVE_SCAPY = True
except ImportError:
    print("⚠️ Scapy not found! Installing...")
    try:
        import pip
        pip.main(["install", "scapy"])
        import scapy.all as scapy
        from scapy.all import ARP, Ether, srp, IP, ICMP, sr1, TCP
        HAVE_SCAPY = True
        print("✅ Scapy installed!")
    except Exception as e:
        print(f"❌ Failed to install scapy: {e}")
        print("Please install manually with: pip install scapy")
        sys.exit(1)

# MASSIVE MAC Vendor Database with Device Types!
MAC_VENDOR_DB = {
    # Apple
    "00:1A:2B": {"vendor": "Intel Corporate", "type": "Computer"},
    "00:1E:8C": {"vendor": "Apple Inc.", "type": "iPhone/iPad/Mac"},
    "00:21:E9": {"vendor": "Apple Inc.", "type": "iPhone/iPad/Mac"},
    "00:23:DF": {"vendor": "Apple Inc.", "type": "iPhone/iPad/Mac"},
    "00:26:BB": {"vendor": "Apple Inc.", "type": "iPhone/iPad/Mac"},
    "AC:DE:48": {"vendor": "Apple Inc.", "type": "iPhone/iPad/Mac"},
    "F0:18:98": {"vendor": "Apple Inc.", "type": "Apple TV"},
    
    # Samsung
    "00:1E:0B": {"vendor": "Samsung Electronics", "type": "Smart TV/Phone"},
    "28:C6:8E": {"vendor": "Samsung Electronics", "type": "Smart TV/Phone"},
    "70:85:C2": {"vendor": "Samsung Electronics", "type": "Smart TV/Phone"},
    
    # LG
    "00:1A:E9": {"vendor": "LG Electronics", "type": "Smart TV/Monitor"},
    "C8:08:E9": {"vendor": "LG Electronics", "type": "Smart TV/Monitor"},
    
    # Sony
    "00:1D:D8": {"vendor": "Sony Corporation", "type": "PlayStation/TV"},
    "00:13:A9": {"vendor": "Sony Corporation", "type": "PlayStation/TV"},
    
    # Routers/Modems
    "7C:8B:CA": {"vendor": "TP-Link Technologies", "type": "Router/Modem"},
    "00:50:56": {"vendor": "VMware", "type": "Virtual Machine (IGNORED)"},
    "00:0C:29": {"vendor": "VMware", "type": "Virtual Machine (IGNORED)"},
    "00:15:5D": {"vendor": "Microsoft Hyper-V", "type": "Virtual Machine (IGNORED)"},
    "00:1C:42": {"vendor": "Cisco Systems", "type": "Router/Switch"},
    "00:25:9C": {"vendor": "Cisco Systems", "type": "Router/Switch"},
    "00:1B:77": {"vendor": "Cisco Systems", "type": "Router/Switch"},
    "90:E6:BA": {"vendor": "Netgear", "type": "Router/Modem"},
    "38:2C:4A": {"vendor": "Asus", "type": "Router/Modem"},
    "00:1B:FC": {"vendor": "D-Link", "type": "Router/Modem"},
    
    # IoT/Cameras
    "00:1D:7E": {"vendor": "Axis Communications", "type": "IP Camera"},
    "00:18:8B": {"vendor": "Dell Inc.", "type": "Computer/Laptop"},
    "00:1A:A0": {"vendor": "Hewlett Packard Enterprise", "type": "Printer/Computer"},
    "00:22:64": {"vendor": "Hewlett Packard Enterprise", "type": "Printer/Computer"},
    "00:23:AE": {"vendor": "Hewlett Packard Enterprise", "type": "Printer/Computer"},
    
    # Phones
    "9C:95:61": {"vendor": "AzureWave (ASUS Phone)", "type": "Smartphone"},
    "F0:9F:C2": {"vendor": "Asus", "type": "Smartphone/Laptop"},
    "14:DA:E9": {"vendor": "Xiaomi Communications", "type": "Smartphone"},
    "28:5F:DB": {"vendor": "Huawei Technologies", "type": "Smartphone"},
    "5C:AA:FD": {"vendor": "Google Pixel", "type": "Smartphone"},
    
    # Gaming
    "00:1D:D8": {"vendor": "Sony", "type": "PlayStation"},
    "00:1F:1F": {"vendor": "Microsoft", "type": "Xbox"},
    "00:26:57": {"vendor": "Nintendo", "type": "Switch/Wii"},
    
    # Others
    "00:24:BE": {"vendor": "Raspberry Pi Foundation", "type": "IoT Device (Raspberry Pi)"},
    "B8:27:EB": {"vendor": "Raspberry Pi Foundation", "type": "IoT Device (Raspberry Pi)"},
    "DC:A6:32": {"vendor": "Raspberry Pi Foundation", "type": "IoT Device (Raspberry Pi)"},
    "A8:93:4A": {"vendor": "Intel Corporation", "type": "Computer/Laptop"},
    "2C:4D:54": {"vendor": "Intel Corporate", "type": "Computer/Laptop"},
    "18:5E:0F": {"vendor": "Intel Corporation", "type": "Computer/Laptop"},
}

# ================================================
# ACTIVATION FUNCTIONS
# ================================================
def activate_agent():
    print("=" * 60)
    print("NETWORKGUARD AI AGENT - ACTIVATION REQUIRED")
    print("=" * 60)
    print("\nPlease get your activation key from your NetworkGuard dashboard!\n")
    
    while True:
        try:
            # Ask for backend URL first
            backend_input = input(f"Enter backend URL (default: {BACKEND_URL}): ").strip()
            if backend_input:
                current_backend = backend_input
            else:
                current_backend = BACKEND_URL
                
            # Ask for activation key
            key_input = input("Enter activation key (enrollment token): ").strip()
            if not key_input:
                print("[WARNING] Key cannot be empty! Please try again.\n")
                continue
            
            print(f"\n[INFO] Activating agent with backend: {current_backend}...")
            print(f"[INFO] Sending enrollment request...")
            
            # Try to enroll with the key
            payload = {
                "enrollment_token": key_input,
                "hostname": socket.gethostname(),
                "ip": get_local_ip()
            }
            
            print(f"[DEBUG] Payload: {payload}")
            
            response = requests.post(
                f"{current_backend}/api/agent/enroll",
                json=payload,
                timeout=30
            )
            
            print(f"[DEBUG] Response status code: {response.status_code}")
            print(f"[DEBUG] Response text: {response.text}")
            
            if response.status_code == 200:
                result = response.json()
                agent_key = result.get("agent_key")
                company_id = result.get("company_id")
                company_name = result.get("company_name")
                
                # Save config
                config["DEFAULT"]["BACKEND_URL"] = current_backend
                config["DEFAULT"]["AGENT_KEY"] = agent_key
                config["DEFAULT"]["COMPANY_ID"] = str(company_id)
                
                with open(CONFIG_FILE, "w") as f:
                    config.write(f)
                
                print(f"\n[OK] SUCCESS! Agent activated!")
                print(f"   Company: {company_name}")
                print(f"   Configuration saved to: {CONFIG_FILE}")
                print("\nStarting agent...")
                time.sleep(2)
                return True, current_backend, agent_key, company_id
            else:
                print(f"\n[ERROR] Activation failed!")
                print(f"   Status: {response.status_code}")
                try:
                    print(f"   Message: {response.json().get('detail', 'Unknown error')}")
                except Exception as e2:
                    print(f"   Response: {response.text}")
                print("\nPlease check your key and try again!\n")
        except Exception as e:
            print(f"\n[ERROR] Connection error: {str(e)}")
            import traceback
            print(f"[DEBUG] Traceback: {traceback.format_exc()}")
            print("Please check your internet connection and backend URL!\n")


def get_local_ip():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.settimeout(2)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        print(f"[DEBUG] Found local IP: {ip}")
        return ip
    except Exception as e:
        print(f"[WARNING] Could not get IP via DNS, using hostname: {str(e)}")
        try:
            hostname = socket.gethostname()
            ip = socket.gethostbyname(hostname)
            print(f"[DEBUG] Hostname IP: {ip}")
            return ip
        except:
            print(f"[WARNING] Could not get IP, using 127.0.0.1")
            return "127.0.0.1"

# ================================================
# DEVICE DISCOVERY FUNCTIONS
# ================================================
def get_local_subnet():
    try:
        hostname = socket.gethostname()
        local_ip = socket.gethostbyname(hostname)
        subnet = ".".join(local_ip.split(".")[:3]) + ".0/24"
        print(f"📍 Local IP: {local_ip}, Subnet: {subnet}")
        return subnet
    except Exception as e:
        print(f"⚠️ Couldn't get local IP: {e}, using 192.168.1.0/24")
        return "192.168.1.0/24"

def get_arp_cache():
    devices = []
    try:
        if platform.system() == "Windows":
            result = subprocess.check_output("arp -a", shell=True, text=True)
            lines = result.splitlines()
            for line in lines:
                line = line.strip()
                if not line:
                    continue
                parts = line.split()
                if len(parts) >= 2 and (len(parts[0].split(".")) == 4 or ":" in parts[0]):
                    ip = parts[0]
                    mac = parts[1].replace("-", ":").upper()
                    if ip.startswith("192.168.") or ip.startswith("10.") or (ip.startswith("172.") and 16 <= int(ip.split(".")[1]) <= 31):
                        if ip not in [d["ip"] for d in devices]:
                            devices.append({"ip": ip, "mac_address": mac, "source": "arp-cache"})
        else:
            result = subprocess.check_output(["arp", "-n"], text=True)
            lines = result.splitlines()
            for line in lines:
                parts = line.split()
                if len(parts) >= 4 and (len(parts[0].split(".")) == 4 or ":" in parts[0]):
                    ip = parts[0]
                    mac = parts[2].upper()
                    if ip.startswith("192.168.") or ip.startswith("10.") or (ip.startswith("172.") and 16 <= int(ip.split(".")[1]) <= 31):
                        if ip not in [d["ip"] for d in devices]:
                            devices.append({"ip": ip, "mac_address": mac, "source": "arp-cache"})
    except Exception as e:
        print(f"⚠️ ARP cache error: {e}")
    return devices

def arp_scan(subnet):
    print(f"🔍 Scanning {subnet} via ARP...")
    devices = []
    try:
        arp = ARP(pdst=subnet)
        ether = Ether(dst="ff:ff:ff:ff:ff:ff")
        packet = ether / arp
        result = srp(packet, timeout=8, verbose=0)[0]
        for sent, received in result:
            devices.append({
                "ip": received.psrc,
                "mac_address": received.hwsrc,
                "source": "arp-scan"
            })
    except Exception as e:
        print(f"⚠️ ARP scan failed: {e}")
    return devices

def ping_device(ip):
    try:
        ping_pkt = IP(dst=ip) / ICMP()
        ping_resp = sr1(ping_pkt, timeout=2, verbose=0)
        if ping_resp:
            return True, ping_resp.ttl
        return False, None
    except:
        return False, None

def get_reverse_dns(ip):
    try:
        hostname, _, _ = socket.gethostbyaddr(ip)
        hostname = hostname.split(".")[0]
        return hostname
    except Exception:
        return "Unknown"

def get_device_info(ip, mac):
    mac_prefix = mac[:8].upper()
    vendor_info = MAC_VENDOR_DB.get(mac_prefix, {
        "vendor": "Unknown Vendor",
        "type": "Unknown Device"
    })
    
    if "Virtual Machine" in vendor_info["type"]:
        return None, None, None, None, None, []
    
    is_online, ttl = ping_device(ip)
    os_family = "Unknown"
    os_name = "Unknown"
    if is_online:
        if ttl <= 64:
            os_family = "Linux/Unix/Android"
            os_name = "Linux/Unix/Android"
        elif ttl <= 128:
            os_family = "Windows"
            os_name = "Windows"
        else:
            os_family = "Network Device/Other"
            os_name = "Network Device OS"
    
    hostname = get_reverse_dns(ip)
    
    common_ports = [22, 80, 443, 139, 445, 1900, 554, 3389, 8080]
    open_ports = []
    for port in common_ports:
        sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        sock.settimeout(0.5)
        try:
            result = sock.connect_ex((ip, port))
            if result == 0:
                open_ports.append(port)
        except:
            pass
        finally:
            sock.close()
    
    device_type = vendor_info["type"]
    if 554 in open_ports:
        device_type = "IP Camera/Streamer"
    elif 1900 in open_ports:
        device_type = "UPnP IoT Device"
    elif 3389 in open_ports:
        device_type = "Windows Computer"
    elif 22 in open_ports:
        device_type = "Linux/SSH Device"
    elif 80 in open_ports or 443 in open_ports:
        if "Router" not in device_type and "Smart TV" not in device_type:
            device_type = "Web-Enabled Device"
    
    return vendor_info["vendor"], os_family, os_name, hostname, device_type, open_ports, is_online

def is_valid_device(ip, mac):
    if not mac or mac == "FF:FF:FF:FF:FF:FF" or mac.startswith("01:00:5E") or mac.startswith("33:33"):
        return False
    if ip.endswith(".255") or ip.endswith(".0"):
        return False
    if (
        ip.startswith("172.16.") or ip.startswith("172.17.") or ip.startswith("172.18.") or 
        ip.startswith("172.19.") or ip.startswith("172.20.") or ip.startswith("172.21.") or 
        ip.startswith("172.22.") or ip.startswith("172.23.") or ip.startswith("172.24.") or 
        ip.startswith("172.25.") or ip.startswith("172.26.") or ip.startswith("172.27.") or 
        ip.startswith("172.28.") or ip.startswith("172.29.") or ip.startswith("172.30.") or 
        ip.startswith("172.31.") or ip.startswith("192.168.56.") or 
        ip.startswith("192.168.33.")
    ):
        return False
    return True

def send_discovered_devices(devices, backend_url, agent_key, company_id):
    print(f"📤 Sending {len(devices)} real devices to backend...")
    url = f"{backend_url}/api/devices/discovery"
    headers = {
        "Content-Type": "application/json",
        "X-Agent-Key": agent_key
    }
    payload = {
        "company_id": company_id,
        "discovered_devices": devices
    }
    try:
        response = requests.post(url, data=json.dumps(payload), headers=headers, timeout=10)
        if response.status_code == 200:
            print(f"✅ Devices sent successfully!")
        else:
            print(f"⚠️ Failed to send devices: {response.status_code} {response.text}")
    except Exception as e:
        print(f"❌ Error sending devices: {e}")

def run_discovery_loop(backend_url, agent_key, company_id):
    subnet = get_local_subnet()
    last_discovery = 0
    
    while True:
        now = time.time()
        if now - last_discovery >= DISCOVERY_INTERVAL:
            try:
                all_devices_dict = {}
                
                arp_devices = arp_scan(subnet)
                for d in arp_devices:
                    all_devices_dict[d["ip"]] = d
                
                arp_cache_devices = get_arp_cache()
                for d in arp_cache_devices:
                    if d["ip"] not in all_devices_dict:
                        all_devices_dict[d["ip"]] = d
                
                final_devices = []
                seen_macs = set()
                for ip, dev in all_devices_dict.items():
                    if not is_valid_device(ip, dev["mac_address"]):
                        continue
                    if dev["mac_address"] in seen_macs:
                        continue
                    seen_macs.add(dev["mac_address"])
                    
                    vendor, os_family, os_name, hostname, device_type, open_ports, is_online = get_device_info(ip, dev["mac_address"])
                    
                    if not vendor:
                        continue
                    
                    final_devices.append({
                        "ip": ip,
                        "mac_address": dev["mac_address"],
                        "vendor": vendor,
                        "os": os_name,
                        "os_family": os_family,
                        "hostname": hostname,
                        "device_type": device_type,
                        "open_ports": open_ports,
                        "name": f"{hostname} ({device_type})" if hostname != "Unknown" else f"{vendor} ({device_type})"
                    })
                    
                    print(f"\n✅ REAL DEVICE FOUND:")
                    print(f"   Name: {final_devices[-1]['name']}")
                    print(f"   IP: {ip}")
                    print(f"   MAC: {dev['mac_address']}")
                    print(f"   Vendor: {vendor}")
                    print(f"   Type: {device_type}")
                    print(f"   OS: {os_name}")
                    print(f"   Hostname: {hostname}")
                    print(f"   Open Ports: {open_ports if open_ports else 'None (filtered)'}")
                
                if final_devices:
                    send_discovered_devices(final_devices, backend_url, agent_key, company_id)
                else:
                    print("\n❌ No real devices found! Check your network.")
                
                last_discovery = now
            
            except Exception as e:
                print(f"⚠️ Discovery error: {e}")
        
        time.sleep(1)

# ================================================
# NETWORK MONITORING FUNCTIONS
# ================================================
def get_network_stats(company_id):
    try:
        extracted_flows = []
        
        print(f"   [Sniffing traffic for {SCAN_INTERVAL} seconds...]")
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
                continue

            start_time = float(flow_pkts[0].time)
            end_time = float(flow_pkts[-1].time)
            flow_duration = max((end_time - start_time) * 1e6, 1e6 * 0.1)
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
            
            if flow_pkts_s > 100:
                print(f"   🔥 HIGH PPS FLOW: {src}:{sport} → {dst}:{dport} | PPS: {flow_pkts_s:.1f}")
            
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
        
        cpu = psutil.cpu_percent()
        mem = psutil.virtual_memory()

        return {
            "timestamp": datetime.now().isoformat(),
            "hostname": socket.gethostname(),
            "ip": get_local_ip(),
            "company_id": company_id,
            "cpu_percent": cpu,
            "memory_percent": mem.percent,
            "flows": extracted_flows[:100]
        }
    except Exception as e:
        print(f"Error collecting advanced stats: {e}")
        return None

def send_to_api(stats, backend_url, agent_key):
    try:
        headers = {"X-Agent-Key": agent_key} if agent_key else {}
        endpoint = "/api/agent/data"
        response = requests.post(
            f"{backend_url}{endpoint}",
            json=stats,
            headers=headers,
            timeout=5,
        )
        if response.status_code == 200:
            return response.json()
    except Exception as e:
        print(f"API Error: {e}")
    return None

def run_monitoring_loop(backend_url, agent_key, company_id):
    scans_done = 0
    threats_detected = 0
    
    while True:
        try:
            print(f"\nScan #{scans_done + 1} - {datetime.now().strftime('%H:%M:%S')}")

            stats = get_network_stats(company_id)
            if not stats:
                time.sleep(1)
                continue

            flows = stats.get("flows", [])
            cpu = stats.get("cpu_percent", 0)
            mem = stats.get("memory_percent", 0)
            total_pkts = sum(f.get("Tot Fwd Pkts", 0) + f.get("Tot Bwd Pkts", 0) for f in flows)
            avg_pkts_s = sum(f.get("Flow Pkts/s", 0) for f in flows) / max(len(flows), 1)
            suspicious = [f for f in flows if f.get("Dst Port") in [4444, 1337, 31337, 8888, 22, 3389]]

            print(f"   Flows captured  : {len(flows)}")
            print(f"   Total packets   : {int(total_pkts)}")
            print(f"   Avg Pkts/s      : {avg_pkts_s:.1f}")
            print(f"   CPU             : {cpu}%  |  RAM : {mem}%")

            if suspicious:
                ports = list({f.get("Dst Port") for f in suspicious})
                print(f"   Suspicious ports: {ports}")

            result = send_to_api(stats, backend_url, agent_key)

            if result:
                threats_count = result.get("threats_processed", 0)
                if threats_count > 0:
                    threats_detected += threats_count
                    print(f"   Threats detected : {threats_count}")
                else:
                    print(f"   No threats detected")

            scans_done += 1
            
        except Exception as e:
            print(f"⚠️ Monitoring error: {e}")
        
        time.sleep(1)

# ================================================
# MAIN - Start both loops in threads
# ================================================
def main():
    print("🚀 NetworkGuard AI - STANDALONE AGENT")
    print("=" * 100)
    
    # Check activation
    if not AGENT_KEY:
        print("\n⚠️ Agent not activated!")
        success, backend_url, agent_key, company_id = activate_agent()
        if not success:
            sys.exit(1)
    else:
        backend_url = BACKEND_URL
        agent_key = AGENT_KEY
        company_id = COMPANY_ID
        print(f"✅ Agent activated!")
        print(f"  - Backend URL: {backend_url}")
        print(f"  - Company ID: {company_id}")
    
    print("=" * 100)
    print("  - Running Device Discovery AND Network Monitoring in one!")
    print("=" * 100)
    
    discovery_thread = threading.Thread(target=run_discovery_loop, args=(backend_url, agent_key, company_id), daemon=True)
    discovery_thread.start()
    
    monitoring_thread = threading.Thread(target=run_monitoring_loop, args=(backend_url, agent_key, company_id), daemon=True)
    monitoring_thread.start()
    
    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        print("\n👋 Goodbye!")
        sys.exit(0)

if __name__ == "__main__":
    main()
