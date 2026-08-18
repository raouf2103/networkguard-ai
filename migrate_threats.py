
import os
from sqlalchemy import create_engine, text
from dotenv import load_dotenv

# Load env vars
load_dotenv(os.path.join(os.path.dirname(__file__), 'backend', '.env.docker'))

# Get DB URL
db_url = os.getenv('DATABASE_URL') or 'postgresql://networkguard:password@localhost:5432/networkguard_db'
if db_url.startswith('postgresql://'):
    db_url = db_url.replace('postgresql://', 'postgresql+psycopg2://', 1)
# If running locally, use localhost instead of postgres container hostname
db_url = db_url.replace('@postgres:', '@localhost:')

print(f"Connecting to DB: {db_url.split('@')[1].split('/')[0]}")

engine = create_engine(db_url)

with engine.connect() as conn:
    # Check current threats
    result = conn.execute(text("SELECT id, company_id, threat_type FROM threats LIMIT 20;"))
    print("\nCurrent threats:")
    for row in result:
        print(f"ID: {row[0]}, Company: {row[1]}, Type: {row[2]}")
    
    # Update threats without company_id to company 2 (PME Alger)
    result = conn.execute(text("UPDATE threats SET company_id = 2 WHERE company_id IS NULL;"))
    conn.commit()
    
    print(f"\nUpdated {result.rowcount} threats!")
    
    # Check again
    result = conn.execute(text("SELECT id, company_id, threat_type FROM threats ORDER BY id DESC LIMIT 20;"))
    print("\nThreats after update:")
    for row in result:
        print(f"ID: {row[0]}, Company: {row[1]}, Type: {row[2]}")

print("\n✅ Migration complete! Now refresh your Menaces page!")
