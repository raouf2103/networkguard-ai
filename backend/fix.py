from database import init_db, SessionLocal, Company
from datetime import datetime, timedelta

init_db()
db = SessionLocal()
for company in db.query(Company).all():
    company.subscription_end = datetime.now() + timedelta(days=30)
db.commit()
db.close()
print("✅ تم تحديث جميع الشركات بنجاح")