
import socket
import time
import random

def test_ddos_detection():
    target_ip = "127.0.0.1"
    target_port = 8080
    
    print("=" * 60)
    print("⚠️  SAFE TEST: Simulating HIGH PPS traffic (only to localhost)")
    print("=" * 60)
    print(f"Target: {target_ip}:{target_port}")
    print("This is a SAFE test that won't affect any real systems!")
    print("Goal: Generate &gt;50,000 PPS to trigger critical alert!")
    print("Starting in 3 seconds...")
    time.sleep(3)
    
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    print("\n🎯 Starting test traffic...")
    start_time = time.time()
    packets_sent = 0
    
    try:
        # Send packets for 10 seconds as fast as possible
        while time.time() - start_time &lt; 10:
            # Send random data
            data = random.randbytes(64)
            sock.sendto(data, (target_ip, target_port))
            packets_sent += 1
            # No sleep—send as fast as possible!
    except KeyboardInterrupt:
        print("\n\nTest stopped by user!")
    finally:
        sock.close()
    
    duration = time.time() - start_time
    pps = packets_sent / duration if duration &gt; 0 else 0
    print(f"\n✅ Test completed!")
    print(f"Packets sent: {packets_sent}")
    print(f"Duration: {duration:.2f} seconds")
    print(f"PPS: {pps:.0f}")
    print(f"\n🚨 Did we trigger? {'YES' if pps &gt; 50000 else 'NO'} (&gt;50k PPS threshold)")
    print("\nNow check the NetworkGuard dashboard 'Menaces' page!")
    print("You should see a DDoS attack alert!")

if __name__ == "__main__":
    test_ddos_detection()

