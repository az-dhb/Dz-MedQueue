"""Données de démonstration. Depuis backend/ : python -m app.seed

SEED_PASSWORD se définit dans .env.

Peut être relancé : les lignes existantes ne sont pas dupliquées.
"""

import csv
import secrets
import sys
from datetime import datetime, time
from pathlib import Path
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models import (
    ConsultationDay,
    DayStatus,
    DoctorProfile,
    Role,
    Specialty,
    Ticket,
    TicketStatus,
    TicketStatusHistory,
    User,
    VisitReason,
)
from app.services.estimation import QueueTicket, estimate_cascade

TZ = ZoneInfo("Africa/Algiers")
CSV_PATH = Path(__file__).resolve().parents[1] / "data" / "specialties.csv"


def get_or_create(db: Session, model, lookup: dict, **values):
    row = db.scalar(select(model).filter_by(**lookup))
    if row is None:
        row = model(**lookup, **values)
        db.add(row)
        db.flush()
    return row


def import_specialties(db: Session, path: Path = CSV_PATH) -> list[str]:
    """Importe le CSV et renvoie la liste des lignes rejetées (EXT-03)."""
    rejected = []
    with path.open(encoding="utf-8-sig", newline="") as f:
        for line, row in enumerate(csv.DictReader(f), start=2):
            name = (row.get("name") or "").strip()
            raw = (row.get("avg_duration_min") or "").strip()
            if not name or not raw.isdecimal() or int(raw) == 0:
                rejected.append(f"ligne {line} : name={name!r} durée={raw!r}")
                continue
            get_or_create(db, Specialty, {"name": name}, avg_duration_min=int(raw))
    return rejected


def seed(db: Session, password: str) -> list[str]:
    rejected = import_specialties(db)

    def user(email, name, role):
        return get_or_create(
            db,
            User,
            {"email": email},
            full_name=name,
            role=role,
            hashed_password=hash_password(password),
        )

    doctor = user("medecin@example.com", "Dr Démo", Role.MEDECIN)
    secretary = user("secretaire@example.com", "Secrétaire Démo", Role.SECRETAIRE)
    patients = [
        user(f"patient{i}@example.com", f"Patient {i}", Role.PATIENT)
        for i in range(1, 4)
    ]
    # Créée ici si le CSV ne la contient pas (ou si sa ligne est rejetée)
    specialty = get_or_create(
        db, Specialty, {"name": "Médecine générale"}, avg_duration_min=15
    )
    get_or_create(
        db,
        DoctorProfile,
        {"user_id": doctor.id},
        specialty_id=specialty.id,
        office_label="Cabinet 1",
    )

    reasons = [
        get_or_create(
            db,
            VisitReason,
            {"code": code},
            label=label,
            duration_min=duration,
            is_priority=priority,
        )
        for code, label, duration, priority in [
            ("CONTROLE", "Contrôle", 10, False),
            ("CONSULTATION", "Consultation", 20, False),
            ("URGENCE", "Urgence", 30, True),
        ]
    ]

    now = datetime.now(TZ)
    day = get_or_create(
        db,
        ConsultationDay,
        {"doctor_id": doctor.id, "day_date": now.date()},
        created_by=secretary.id,
        start_time=time(9),
        end_time=time(17),
        status=DayStatus.OPEN,
    )

    if db.scalar(select(Ticket).filter_by(consultation_day_id=day.id)) is None:
        holders = [{"patient_id": p.id} for p in patients]
        holders.append({"walk_in_name": "Patient sans compte"})
        chosen = [reasons[1], reasons[0], reasons[1], reasons[2]]
        start = datetime.combine(day.day_date, day.start_time, TZ)
        result = estimate_cascade(
            [
                QueueTicket(
                    n, n, TicketStatus.EN_ATTENTE, r.duration_min, r.is_priority
                )
                for n, r in enumerate(chosen, start=1)
            ],
            now=now,
            day_start=start,
            day_end=datetime.combine(day.day_date, day.end_time, TZ),
        )
        by_number = {e.ticket_id: e for e in result.estimates}
        for number, (holder, reason) in enumerate(zip(holders, chosen), start=1):
            db.add(
                Ticket(
                    **holder,
                    consultation_day_id=day.id,
                    reason_id=reason.id,
                    ticket_number=number,
                    duration_min=reason.duration_min,
                    queue_position=by_number[number].queue_position,
                    estimated_time=by_number[number].estimated_time,
                    # jeton factice : la signature (NFR-10) reste à implémenter
                    qr_token=secrets.token_urlsafe(32),
                    history=[
                        TicketStatusHistory(
                            to_status=TicketStatus.EN_ATTENTE, changed_by=secretary.id
                        )
                    ],
                )
            )
    db.commit()
    return rejected


def main() -> None:
    if settings.environment == "production":
        sys.exit("Le seed de démonstration est interdit en production.")
    password = settings.seed_password  # variable d'environnement ou fichier .env
    if len(password) < 8:
        sys.exit("Définir SEED_PASSWORD (8 caractères minimum).")
    with SessionLocal() as db:
        for line in seed(db, password):
            print("Rejetée :", line)
    print("Seed terminé.")


if __name__ == "__main__":
    main()
