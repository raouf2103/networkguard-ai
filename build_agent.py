
import os
import sys
import platform
import subprocess
from pathlib import Path

def main():
    print("=" * 60)
    print("NETWORKGUARD AI - AGENT BUILDER")
    print("=" * 60)
    
    # Check PyInstaller
    try:
        import PyInstaller
        print(f"[OK] PyInstaller found: {PyInstaller.__version__}")
    except ImportError:
        print("[INFO] PyInstaller not found! Installing...")
        subprocess.check_call([sys.executable, "-m", "pip", "install", "pyinstaller"])
        print("[OK] PyInstaller installed!")
    
    # Determine target platform
    current_platform = platform.system().lower()
    print(f"\n[INFO] Target platform: {current_platform}")
    
    # Build command
    pyinstaller_cmd = [
        sys.executable, "-m", "PyInstaller",
        "--onefile",
        "--name=networkguard-agent",
        "--hidden-import=scapy",
        "--hidden-import=scapy.all",
        "--hidden-import=psutil",
        "standalone_agent.py"
    ]
    
    print(f"\n[INFO] Building with command: {' '.join(pyinstaller_cmd)}")
    print("\n" + "=" * 60)
    
    # Run build
    try:
        subprocess.check_call(pyinstaller_cmd)
        print("\n" + "=" * 60)
        print("[OK] BUILD SUCCESSFUL!")
        print(f"[INFO] Executable location: {os.path.abspath('dist')}")
        print("=" * 60)
        
        if current_platform == "windows":
            exe_path = os.path.abspath("dist/networkguard-agent.exe")
        elif current_platform == "darwin":
            exe_path = os.path.abspath("dist/networkguard-agent")
        else:
            exe_path = os.path.abspath("dist/networkguard-agent")
            
        print(f"\nExecutable file: {exe_path}")
        
    except Exception as e:
        print(f"\n[ERROR] BUILD FAILED! {e}")
        sys.exit(1)

if __name__ == "__main__":
    main()
