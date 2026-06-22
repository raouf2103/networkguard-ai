
import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "backend"))
from ai_model import AI_MODEL
from datetime import datetime

print("Testing NetworkGuard AI Threat Detection...\n")

# Test 1: Safe traffic (normal web traffic)
safe_flow = {
    "Flow Duration": 500000,  # 0.5 seconds
    "Tot Fwd Pkts": 10,
    "Tot Bwd Pkts": 10,
    "TotLen Fwd Pkts": 5000,
    "TotLen Bwd Pkts": 5000,
    "Fwd Pkt Len Max": 1500,
    "Fwd Pkt Len Min": 50,
    "Fwd Pkt Len Mean": 500,
    "Bwd Pkt Len Max": 1500,
    "Bwd Pkt Len Min": 50,
    "Bwd Pkt Len Mean": 500,
    "Flow Byts/s": 20000,  # 20 KB/s
    "Flow Pkts/s": 20,
    "FIN Flag Cnt": 0,
    "SYN Flag Cnt": 1,
    "RST Flag Cnt": 0,
    "PSH Flag Cnt": 2,
    "ACK Flag Cnt": 9,
    "URG Flag Cnt": 0,
    "Down/Up Ratio": 1.0,
    "Init Fwd Win Byts": 65535,
    "Init Bwd Win Byts": 65535,
    "Dst Port": 443,
    "Src IP": "192.168.1.100"
}

print("Test 1: Safe normal web traffic (should be 'safe')")
result = AI_MODEL.analyze(safe_flow)
print(f"   Threat Level: {result['threat_level']}")
print(f"   Threat Type : {result['threat_type']}")
print(f"   Anomaly Score: {result['anomaly_score']:.2f}")
print()

# Test 2: Port scan (many SYN flags)
port_scan_flow = safe_flow.copy()
port_scan_flow["SYN Flag Cnt"] = 150
port_scan_flow["Flow Pkts/s"] = 1200
port_scan_flow["Dst Port"] = 22

print("Test 2: Port scan (150 SYN flags, high PPS)")
result = AI_MODEL.analyze(port_scan_flow)
print(f"   Threat Level: {result['threat_level']}")
print(f"   Threat Type : {result['threat_type']}")
print(f"   Anomaly Score: {result['anomaly_score']:.2f}")
print()

# Test 3: C2 communication to suspicious port
c2_flow = safe_flow.copy()
c2_flow["Dst Port"] = 4444
c2_flow["Flow Pkts/s"] = 1500

print("Test 3: C2 communication (port 4444, high PPS)")
result = AI_MODEL.analyze(c2_flow)
print(f"   Threat Level: {result['threat_level']}")
print(f"   Threat Type : {result['threat_type']}")
print(f"   Anomaly Score: {result['anomaly_score']:.2f}")
print()

# Test 4: DDoS (extremely high PPS)
ddos_flow = safe_flow.copy()
ddos_flow["Flow Pkts/s"] = 15000
ddos_flow["Flow Byts/s"] = 8_000_000  # 8 MB/s

print("Test 4: DDoS attack (15,000 PPS, high bandwidth)")
result = AI_MODEL.analyze(ddos_flow)
print(f"   Threat Level: {result['threat_level']}")
print(f"   Threat Type : {result['threat_type']}")
print(f"   Anomaly Score: {result['anomaly_score']:.2f}")
print()

print("✅ Threat detection test complete!")
