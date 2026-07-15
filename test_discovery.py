
import socket
import sys
import platform
import subprocess
try:
    from scapy.all import ARP, Ether, srp, IP, ICMP, sr1
    from scapy.layers.inet import IP, ICMP
    print("Scapy is installed!")
except ImportError:
    print("Scapy not found! Please install it with 'pip install scapy'")
    sys.exit(1)

def get_local_subnet():
    try:
        hostname = socket.gethostname()
        local_ip = socket.gethostbyname(hostname)
        print("Local IP: " + local_ip)
        subnet = ".".join(local_ip.split(".")[:3]) + ".0/24"
        print("Scanning subnet: " + subnet)
        return subnet
    except Exception as e:
        print("Couldn't determine local subnet, defaulting to 192.168.1.0/24: " + str(e))
        return "192.168.1.0/24"

def get_arp_cache():
    print("\nChecking local ARP cache...")
    devices = []
    try:
        if platform.system() == "Windows":
            result = subprocess.check_output("arp -a", shell=True, text=True)
            lines = result.splitlines()
            for line in lines:
                if line.strip() and "-" in line:
                    parts = line.split()
                    if len(parts) >= 2:
                        ip = parts[0]
                        mac = parts[1].replace("-", ":").upper()
                        if ip.startswith("192.168.") or ip.startswith("10.") or (ip.startswith("172.") and 16 <= int(ip.split(".")[1]) <=31):
                            devices.append({"ip": ip, "mac_address": mac, "source": "arp-cache"})
        else:
            result = subprocess.check_output(["arp", "-n"], text=True)
            lines = result.splitlines()
            for line in lines:
                parts = line.split()
                if len(parts) >=4:
                    ip = parts[0]
                    mac = parts[2].upper()
                    if ip.startswith("192.168.") or ip.startswith("10.") or (ip.startswith("172.") and 16 <= int(ip.split(".")[1]) <=31):
                        devices.append({"ip": ip, "mac_address": mac, "source": "arp-cache"})
    except Exception as e:
        print("Error reading ARP cache: " + str(e))
    return devices

def arp_scan(subnet):
    print("\nStarting ARP scan (timeout: 5 seconds)...")
    arp = ARP(pdst=subnet)
    ether = Ether(dst="ff:ff:ff:ff:ff:ff")
    packet = ether/arp
    result = srp(packet, timeout=5, verbose=0)[0]
    devices = []
    for sent, received in result:
        devices.append({"ip": received.psrc, "mac_address": received.hwsrc, "source": "arp-scan"})
    return devices

def get_device_info(ip, mac):
    # Try to get OS family with TTL from ICMP
    os_family = "Unknown"
    os_name = "Unknown"
    try:
        ping_pkt = IP(dst=ip)/ICMP()
        ping_resp = sr1(ping_pkt, timeout=1, verbose=0)
        if ping_resp:
            ttl = ping_resp.ttl
            if ttl <= 64:
                os_family = "Linux/Unix"
                os_name = "Linux/Unix"
            elif ttl <= 128:
                os_family = "Windows"
                os_name = "Windows"
            else:
                os_family = "Other"
    except Exception as e:
        pass

    vendor_map = {
        "00:1A:2B": "Intel Corporate",
        "00:1E:8C": "Apple, Inc.",
        "00:21:E9": "Apple, Inc.",
        "00:23:DF": "Apple, Inc.",
        "00:26:BB": "Apple, Inc.",
        "00:30:65": "Cisco Systems, Inc.",
        "00:50:56": "VMware, Inc.",
        "00:0C:29": "VMware, Inc.",
        "00:15:5D": "Microsoft Corporation",
        "00:18:8B": "Dell Inc.",
        "00:1A:A0": "Hewlett Packard",
        "00:22:64": "Hewlett Packard",
        "00:23:AE": "Hewlett Packard",
        "00:1E:0B": "Samsung Electronics",
        "00:1A:E9": "LG Electronics",
        "00:1D:D8": "Sony Corporation",
        "00:24:BE": "Raspberry Pi Foundation",
        "B8:27:EB": "Raspberry Pi Foundation",
        "DC:A6:32": "Raspberry Pi Foundation",
        "7C:8B:CA": "Tp-Link Technologies Co.,Ltd.",
        "A8:93:4A": "Intel Corporate"
    }
    vendor = "Unknown"
    mac_prefix = mac[:8].upper()
    if mac_prefix in vendor_map:
        vendor = vendor_map[mac_prefix]
    return vendor, os_family, os_name

if __name__ == "__main__":
    subnet = get_local_subnet()
    
    all_devices = {}
    
    arp_scan_devices = arp_scan(subnet)
    for dev in arp_scan_devices:
        if dev["ip"] not in all_devices:
            all_devices[dev["ip"]] = dev
    
    arp_cache_devices = get_arp_cache()
    for dev in arp_cache_devices:
        if dev["ip"] not in all_devices:
            all_devices[dev["ip"]] = dev
    
    final_devices = []
    for ip, dev in all_devices.items():
        vendor, os_family, os_name = get_device_info(ip, dev["mac_address"])
        final_devices.append({
            "ip": ip,
            "mac_address": dev["mac_address"],
            "vendor": vendor,
            "os": os_name,
            "os_family": os_family,
            "name": vendor + " Device (" + ip + ")"
        })
        print("Found device: " + ip + " (" + dev["mac_address"] + ") - " + vendor + " (" + dev["source"] + ")")
    
    print("\nScan complete! Found " + str(len(final_devices)) + " devices!")
