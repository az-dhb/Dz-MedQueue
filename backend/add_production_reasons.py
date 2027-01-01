
from sqlalchemy import select

from app.core.database import SessionLocal
from app.models.clinic import VisitReason

REASONS = [
    ("CONTROLE", "Contrôle", 10, False),
    ("CONSULTATION", "Consultation", 20, False),
    ("URGENCE", "Urgence", 30, True),
]

def main():
    with SessionLocal() as db:
        for code, label, duration, priority in REASONS:
            existing = db.scalar(
                select(VisitReason).where(VisitReason.code == code)
            )

            if existing:
                print(f"Already exists: {code}")
                continue

            db.add(
                VisitReason(
                    code=code,
                    label=label,
                    duration_min=duration,
                    is_priority=priority,
                )
            )
            print(f"Added: {code}")

        db.commit()
        print("Production reasons initialized successfully.")

if __name__ == "__main__":
    main()
