import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "backend"))
from main import app, get_db, get_current_user
from fastapi.testclient import TestClient
from unittest.mock import Mock, MagicMock

client = TestClient(app)

# Let's connect directly to the DB and test the endpoint
from database import SessionLocal, Company, User
from datetime import datetime
import pytz

db = SessionLocal()

print("=== Testing /api/superadmin/stats endpoint ===")

# Get the super admin user
super_admin = db.query(User).filter(User.role == "superadmin").first()
print(f"Super admin found: {super_admin.email}")

companies = db.query(Company).all()
print(f"\nCompanies in DB:")
for c in companies:
    print(f"- {c.id}: {c.name}, active={c.active}, users_count={len(c.users)}, threats_count={len(c.threats)}")
    print(f"  subscription_end: {c.subscription_end}, days_left: {(c.subscription_end - datetime.now()).days}")

db.close()
