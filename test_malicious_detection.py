
import socket
import time

def test_malicious_ip_detection():
    test_malicious_ip = "192.0.2.1"  # From our test list
    target_port = 80
    
    print("=" * 60)
    print("⚠️  SAFE TEST: Testing Malicious IP Detection")
    print("=" * 60)
    print(f"Test IP: {test_malicious_ip} (from test malicious list)")
    print("This is a SAFE test using a reserved TEST-NET IP!")
    print("Starting in 3 seconds...")
    time.sleep(3)
    
    print("\n🎯 Making test connections to malicious IP...")
    
    for i in range(5):
        try:
            sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            sock.settimeout(1)
            sock.connect((test_malicious_ip, target_port))
            sock.close()
        except:
            # Expected to fail, that's fine—we just want the traffic to be captured
            pass
        print(f"Connection attempt {i+1}/5 complete")
        time.sleep(0.5)
    
    print("\n✅ Test completed!")
    print("\nNow check the NetworkGuard dashboard 'Menaces' page!")
    print("You should see a 'Malicious IP' critical alert!")

if __name__ == "__main__":
    test_malicious_ip_detection()

