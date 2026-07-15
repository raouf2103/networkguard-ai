
import time
import json
import socket
import platform
import subprocess
import sys
from pathlib import Path

# Fix Unicode output on Windows
if sys.platform == "win32":
    import io
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

# Add backend directory to path
sys.path.insert(0, str(Path(__file__).parent / "backend"))

import requests
from dotenv import load_dotenv

# Try to import scapy
HAVE_SCAPY = False
try:
    from scapy.all import ARP, Ether, srp, IP, ICMP, sr1, TCP
    from scapy.layers.inet import IP, ICMP
    HAVE_SCAPY = True
except ImportError:
    print("⚠️ Scapy not found! Installing...")
    try:
        import pip
        pip.main(["install", "scapy"])
        from scapy.all import ARP, Ether, srp, IP, ICMP, sr1, TCP
        from scapy.layers.inet import IP, ICMP
        HAVE_SCAPY = True
        print("✅ Scapy installed!")
    except Exception as e:
        print(f"❌ Failed to install scapy: {e}")
        print("Please install manually with: pip install scapy")
        sys.exit(1)

load_dotenv(dotenv_path=Path(__file__).parent / "backend" / ".env")

# Configuration
BACKEND_URL = "http://127.0.0.1:8000"
AGENT_KEY = "_X3NEA1_IoLHaoh2bwNWOGnExOy1OzTLE_Ie1g9BaS8"  # Global agent key from backend env
COMPANY_ID = 2  # PME Alger's company ID
SCAN_INTERVAL = 15  # Seconds between scans (slower for more accurate results)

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
    "00:21:E9": {"vendor": "Apple Inc.", "type": "iPhone/iPad/Mac"},
    
    # Samsung
    "00:1E:0B": {"vendor": "Samsung Electronics", "type": "Smart TV/Phone"},
    "28:C6:8E": {"vendor": "Samsung Electronics", "type": "Smart TV/Phone"},
    "70:85:C2": {"vendor": "Samsung Electronics", "type": "Smart TV/Phone"},
    "00:00:F0": {"vendor": "Samsung Electronics", "type": "Smart TV/Phone"},
    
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
    "00:0C:29": {"vendor": "VMware", "type": "Virtual Machine (IGNORED)"},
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
    print("📋 Checking ARP cache...")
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
        result = srp(packet, timeout=8, verbose=0)[0]  # Longer timeout for more devices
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
    """Check if a device is actually online and responding to ping"""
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
        # Clean up hostname
        hostname = hostname.split(".")[0]  # Remove domain if present
        return hostname
    except Exception:
        return "Unknown"

def get_device_info(ip, mac):
    mac_prefix = mac[:8].upper()
    vendor_info = MAC_VENDOR_DB.get(mac_prefix, {
        "vendor": "Unknown Vendor",
        "type": "Unknown Device"
    })
    
    # Check if this is a virtual device we should ignore
    if "Virtual Machine" in vendor_info["type"]:
        return None, None, None, None, None, []
    
    # Get OS from TTL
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
    
    # Get hostname
    hostname = get_reverse_dns(ip)
    
    # Port scan for more clues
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
    
    # Refine device type based on open ports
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
    
    # Create device name
    if hostname != "Unknown":
        device_name = f"{hostname} ({vendor_info['vendor']})"
    else:
        device_name = f"{vendor_info['vendor']} ({device_type})"
    
    return vendor_info["vendor"], os_family, os_name, hostname, device_type, open_ports, is_online

def is_valid_device(ip, mac):
    # Filter out all invalid MAC addresses
    if not mac or mac == "FF:FF:FF:FF:FF:FF" or mac.startswith("01:00:5E") or mac.startswith("33:33"):
        return False
    # Filter out all broadcast IP addresses
    if ip.endswith(".255"):
        return False
    # Filter out all Docker/VirtualBox/VMware virtual subnets
    if (
        ip.startswith("172.16.") or ip.startswith("172.17.") or ip.startswith("172.18.") or 
        ip.startswith("172.19.") or ip.startswith("172.20.") or ip.startswith("172.21.") or 
        ip.startswith("172.22.") or ip.startswith("172.23.") or ip.startswith("172.24.") or 
        ip.startswith("172.25.") or ip.startswith("172.26.") or ip.startswith("172.27.") or 
        ip.startswith("172.28.") or ip.startswith("172.29.") or ip.startswith("172.30.") or 
        ip.startswith("172.31.") or ip.startswith("192.168.56.") or 
        ip.startswith("192.168.33.")  # VMware default
    ):
        return False
    return True

def send_discovered_devices(devices):
    print(f"📤 Sending {len(devices)} real devices to backend...")
    url = f"{BACKEND_URL}/api/devices/discovery"
    headers = {
        "Content-Type": "application/json",
        "X-Agent-Key": AGENT_KEY
    }
    payload = {
        "company_id": COMPANY_ID,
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

def main():
    print("🚀 NetworkGuard AI - REAL Device Discovery Agent")
    print("=" * 100)
    
    subnet = get_local_subnet()
    
    try:
        while True:
            all_devices_dict = {}
            
            # Step 1: ARP Scan
            arp_devices = arp_scan(subnet)
            for d in arp_devices:
                all_devices_dict[d["ip"]] = d
            
            # Step 2: ARP Cache
            arp_cache_devices = get_arp_cache()
            for d in arp_cache_devices:
                if d["ip"] not in all_devices_dict:
                    all_devices_dict[d["ip"]] = d
            
            # Step 3: Process, filter, and get detailed info for ONLY real devices
            final_devices = []
            seen_macs = set()
            for ip, dev in all_devices_dict.items():
                if not is_valid_device(ip, dev["mac_address"]):
                    continue
                if dev["mac_address"] in seen_macs:
                    continue  # De-duplicate by MAC address
                seen_macs.add(dev["mac_address"])
                
                # Get all the detailed info!
                vendor, os_family, os_name, hostname, device_type, open_ports, is_online = get_device_info(ip, dev["mac_address"])
                
                if not is_online or not vendor:  # Skip offline or invalid devices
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
                
                # Print detailed info in the terminal
                print(f"\n✅ REAL DEVICE FOUND:")
                print(f"   Name: {final_devices[-1]['name']}")
                print(f"   IP: {ip}")
                print(f"   MAC: {dev['mac_address']}")
                print(f"   Vendor: {vendor}")
                print(f"   Type: {device_type}")
                print(f"   OS: {os_name}")
                print(f"   Hostname: {hostname}")
                print(f"   Open Ports: {open_ports if open_ports else 'None (filtered)'}")
            
            # Send to backend
            if final_devices:
                send_discovered_devices(final_devices)
            else:
                print("\n❌ No real devices found! Check your network.")
            
            print(f"\n😴 Next scan in {SCAN_INTERVAL} seconds...\n")
            time.sleep(SCAN_INTERVAL)
            
    except KeyboardInterrupt:
        print("\n👋 Goodbye!")

if __name__ == "__main__":
    main()
