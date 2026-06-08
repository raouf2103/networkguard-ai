from database import SessionLocal, Company
from datetime import datetime, timedelta

db = SessionLocal()
companies = db.query(Company).all()

for company in companies:
    # Met une date d'expiration valide (30 jours à partir de maintenant)
    if company.subscription_end is None or company.subscription_end.year > 2030:
        company.subscription_end = datetime.now() + timedelta(days=30)
        print(f"✅ {company.name} : nouvelle expiration = {company.subscription_end}")
    else:
        print(f"ℹ️ {company.name} : expire le {company.subscription_end}")

db.commit()
db.close()
print("🎉 Correction terminée. Toutes les entreprises ont une date d'expiration valide.")