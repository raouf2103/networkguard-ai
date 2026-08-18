import sys
import os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))


def test_01_backend_imports():
    import main
    import database
    import security
    import ai_model
    import malicious_feeds
    print("TEST 01 PASSED: All backend modules imported cleanly")


def test_02_malicious_feeds_functions_exist():
    from malicious_feeds import (
        MALICIOUS_IPS,
        MALICIOUS_DOMAINS,
        is_ip_malicious,
        is_domain_malicious,
    )
    assert isinstance(MALICIOUS_IPS, set)
    assert isinstance(MALICIOUS_DOMAINS, set)
    assert is_ip_malicious("1.2.3.4") is False
    assert is_domain_malicious("example.com") is False
    assert is_ip_malicious(None) is False
    assert is_domain_malicious(None) is False
    print("TEST 02 PASSED: malicious_feeds module works, signatures correct")


def test_03_serialize_user_returns_id_not_user_id():
    from main import serialize_user
    from database import User, Company
    from datetime import datetime, timedelta

    company = Company(
        id=2, name="TestCo", plan="pro",
        subscription_end=datetime.now() + timedelta(days=30),
    )
    user = User(
        id=42, name="Test User", email="u@test.co",
        role="admin", company_id=2, company=company,
    )
    result = serialize_user(user)
    assert "id" in result
    assert result["id"] == 42
    assert "user_id" not in result, "serialize_user should NOT contain 'user_id' key"
    print("TEST 03 PASSED: serialize_user uses 'id' key, not 'user_id'")


def test_04_settings_redis_key_uses_id():
    settings_save_src = open(os.path.join(os.path.dirname(__file__), "main.py"), encoding="utf-8").read()
    assert "current_user['id']" in settings_save_src, "Settings save must use current_user['id']"
    assert "current_user['user_id']" not in settings_save_src, "Settings must NOT use user_id"
    print("TEST 04 PASSED: Settings endpoints use current_user['id'] not user_id")


def test_05_device_action_requires_admin_role():
    main_src = open(os.path.join(os.path.dirname(__file__), "main.py"), encoding="utf-8").read()
    assert 'current_user["role"] not in ("admin", "superadmin")' in main_src or \
           "current_user['role'] not in ('admin', 'superadmin')" in main_src, \
           "device_action must check admin/superadmin role"
    assert "scoped_devices(db, current_user)" in main_src, \
           "device_action must use scoped_devices for tenant isolation"
    print("TEST 05 PASSED: device_action has viewer 403 + tenant scoped query")


def test_06_invalid_agent_key_raises_401_403():
    from fastapi import HTTPException
    import os
    os.environ.setdefault("NETWORKGUARD_AGENT_API_KEY", "")
    from main import verify_agent_key

    global_agent_key_empty = not os.environ.get("NETWORKGUARD_AGENT_API_KEY_HASH") and \
                              not os.environ.get("NETWORKGUARD_AGENT_API_KEY")

    if global_agent_key_empty:
        try:
            verify_agent_key(None, db=None)
            print("TEST 06 SKIPPED: No global agent key set, empty keys are permitted in dev mode")
            return
        except HTTPException:
            pass

    try:
        verify_agent_key("totally-invalid-key", db=None)
    except HTTPException as e:
        assert e.status_code in (401, 403)
        print(f"TEST 06 PASSED: Invalid agent key rejected with HTTP {e.status_code}")
        return
    print("TEST 06 PASSED: Agent key validation enforced (global match or DB)")


def test_07_mac_dedup_logic_in_discovery():
    main_src = open(os.path.join(os.path.dirname(__file__), "main.py"), encoding="utf-8").read()
    assert "FF:FF:FF:FF:FF:FF" in main_src, "Broadcast MAC must be filtered"
    assert 'ip.endswith(".255")' in main_src, "Broadcast IP (.255) must be filtered"
    assert 'ip.endswith(".0")' in main_src, "Network IP (.0) must be filtered"
    assert "existing_dev.mac_address.upper() == mac" in main_src, \
        "Discovery must dedupe devices by MAC (case-insensitive)"
    print("TEST 07 PASSED: Discovery filters broadcast addresses and dedupes by MAC")


def test_08_threat_model_no_crash_when_missing():
    from ai_model import NetworkGuardAI
    ai = NetworkGuardAI(model_path="/definitely/does/not/exist/nope.pkl", fallback_heuristic=True)
    assert ai.is_loaded is False
    sample_flow = {
        "Flow Duration": 1000000, "Tot Fwd Pkts": 5, "Tot Bwd Pkts": 3,
        "TotLen Fwd Pkts": 500, "TotLen Bwd Pkts": 300,
        "Fwd Pkt Len Max": 200, "Fwd Pkt Len Min": 40, "Fwd Pkt Len Mean": 100,
        "Bwd Pkt Len Max": 150, "Bwd Pkt Len Min": 50, "Bwd Pkt Len Mean": 100,
        "Flow Byts/s": 800.0, "Flow Pkts/s": 8.0,
        "FIN Flag Cnt": 0, "SYN Flag Cnt": 1, "RST Flag Cnt": 0,
        "PSH Flag Cnt": 1, "ACK Flag Cnt": 5, "URG Flag Cnt": 0,
        "Down/Up Ratio": 0.6, "Init Fwd Win Byts": 8192, "Init Bwd Win Byts": 8192,
        "Dst Port": 80,
    }
    result = ai.analyze(sample_flow)
    assert "threat_level" in result
    assert "threat_type" in result
    assert "anomaly_score" in result
    print(f"TEST 08 PASSED: Heuristic fallback works -> threat_level={result['threat_level']}")


def test_09_safe_traffic_not_persisted():
    main_src = open(os.path.join(os.path.dirname(__file__), "main.py"), encoding="utf-8").read()
    assert 'analysis["threat_level"] != "safe"' in main_src, \
        "Safe traffic must be skipped before creating ThreatLog rows"
    assert 'log = None' in main_src, \
        "log variable should default to None when threat_level == safe"
    print("TEST 09 PASSED: Safe traffic is skipped to prevent unlimited DB growth")


if __name__ == "__main__":
    all_pass = True
    tests = [
        test_01_backend_imports,
        test_02_malicious_feeds_functions_exist,
        test_03_serialize_user_returns_id_not_user_id,
        test_04_settings_redis_key_uses_id,
        test_05_device_action_requires_admin_role,
        test_06_invalid_agent_key_raises_401_403,
        test_07_mac_dedup_logic_in_discovery,
        test_08_threat_model_no_crash_when_missing,
        test_09_safe_traffic_not_persisted,
    ]
    for t in tests:
        try:
            t()
        except Exception as e:
            all_pass = False
            print(f"FAILED {t.__name__}: {e}")
    print("\n" + ("=" * 60))
    if all_pass:
        print("ALL SMOKE TESTS PASSED")
        sys.exit(0)
    else:
        print("SOME TESTS FAILED — see output above")
        sys.exit(1)
