import secrets
from datetime import datetime, time
from zoneinfo import ZoneInfo

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import create_qr_token
from app.models import (
    ConsultationDay,
    DayStatus,
    IllegalTransitionError,
    Role,
    Ticket,
    TicketStatus,
    TicketStatusHistory,
    User,
    VisitReason,
)
from app.services.estimation import QueueTicket, estimate_cascade

TZ = ZoneInfo("Africa/Algiers")

ACTIVE_STATUSES = (
    TicketStatus.EN_ATTENTE,
    TicketStatus.APPELE,
    TicketStatus.EN_CONSULTATION,
)


class TicketServiceError(Exception):
    pass


class NotFoundError(TicketServiceError):
    pass


class ConflictError(TicketServiceError):
    pass


def _aware(value: datetime) -> datetime:
    """SQLite peut renvoyer des dates sans fuseau horaire."""
    if value.tzinfo is None:
        return value.replace(tzinfo=TZ)
    return value


def _day_datetime(day: ConsultationDay, value: time) -> datetime:
    return datetime.combine(day.day_date, value, TZ)


def _lock_day(db: Session, day_id: int) -> ConsultationDay:
    day = db.scalar(
        select(ConsultationDay).where(ConsultationDay.id == day_id).with_for_update()
    )
    if day is None:
        raise NotFoundError("Consultation day not found")
    return day


def _recalculate_queue(db: Session, day: ConsultationDay) -> None:
    tickets = list(
        db.scalars(
            select(Ticket)
            .where(Ticket.consultation_day_id == day.id)
            .order_by(Ticket.ticket_number)
        ).all()
    )

    now = datetime.now(TZ)

    queue_items = [
        QueueTicket(
            id=t.id,
            ticket_number=t.ticket_number,
            status=t.status,
            duration_min=t.duration_min,
            is_priority=t.reason.is_priority,
            delay_min=t.delay_min,
            started_at=_aware(t.started_at) if t.started_at else None,
            available_at=_aware(t.available_at) if t.available_at else None,
        )
        for t in tickets
    ]

    result = estimate_cascade(
        queue_items,
        now=now,
        day_start=_day_datetime(day, day.start_time),
        day_end=_day_datetime(day, day.end_time),
    )

    estimates = {item.ticket_id: item for item in result.estimates}

    for ticket in tickets:
        estimate = estimates.get(ticket.id)
        if estimate:
            ticket.queue_position = estimate.queue_position
            ticket.estimated_time = estimate.estimated_time
        elif ticket.status not in ACTIVE_STATUSES:
            ticket.queue_position = 0

    db.flush()


def create_ticket(
    db: Session,
    actor: User,
    consultation_day_id: int,
    reason_id: int,
    walk_in_name: str | None = None,
) -> Ticket:
    day = _lock_day(db, consultation_day_id)

    if day.status != DayStatus.OPEN:
        raise ConflictError("Consultation day is not open")

    if actor.role == Role.PATIENT:
        if walk_in_name is not None:
            raise ConflictError("Patients cannot create walk-in tickets")
        patient_id = actor.id
    else:
        if not walk_in_name:
            raise ConflictError("Staff must provide a walk-in patient name")
        patient_id = None

    reason = db.get(VisitReason, reason_id)
    if reason is None:
        raise NotFoundError("Visit reason not found")

    if patient_id is not None:
        existing = db.scalar(
            select(Ticket).where(
                Ticket.consultation_day_id == day.id,
                Ticket.patient_id == patient_id,
                Ticket.status.in_(ACTIVE_STATUSES),
            )
        )
        if existing:
            raise ConflictError("Patient already has an active ticket today")

    last_number = (
        db.scalar(
            select(func.max(Ticket.ticket_number)).where(
                Ticket.consultation_day_id == day.id
            )
        )
        or 0
    )

    now = datetime.now(TZ)

    ticket = Ticket(
        consultation_day_id=day.id,
        patient_id=patient_id,
        walk_in_name=walk_in_name,
        reason_id=reason.id,
        ticket_number=last_number + 1,
        status=TicketStatus.EN_ATTENTE,
        duration_min=reason.duration_min,
        queue_position=0,
        estimated_time=max(now, _day_datetime(day, day.start_time)),
        delay_min=0,
        history=[
            TicketStatusHistory(
                from_status=None,
                to_status=TicketStatus.EN_ATTENTE,
                changed_by=actor.id,
                changed_at=now,
            )
        ],
    )

    try:
        # Temporary unique value satisfies the NOT NULL constraint.
        ticket.qr_token = secrets.token_urlsafe(32)

        db.add(ticket)
        db.flush()

        # Replace it with the signed token containing the real ticket ID.
        ticket.qr_token = create_qr_token(ticket.id)
        db.flush()

        _recalculate_queue(db, day)
        db.commit()
        db.refresh(ticket)
        return ticket
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError("A conflicting ticket already exists") from exc
    except Exception:
        db.rollback()
        raise


def get_queue(db: Session, day_id: int) -> list[Ticket]:
    day = db.get(ConsultationDay, day_id)
    if day is None:
        raise NotFoundError("Consultation day not found")

    return list(
        db.scalars(
            select(Ticket)
            .where(Ticket.consultation_day_id == day_id)
            .order_by(Ticket.queue_position, Ticket.ticket_number)
        ).all()
    )


def call_next_patient(
    db: Session,
    day_id: int,
    actor: User,
) -> Ticket:
    if actor.role not in (Role.MEDECIN, Role.SECRETAIRE):
        raise ConflictError("Only staff can call patients")

    day = _lock_day(db, day_id)

    if day.status != DayStatus.OPEN:
        raise ConflictError("Consultation day is not open")

    try:
        _recalculate_queue(db, day)

        # Do not call another patient while someone is already called
        # or currently in consultation.
        busy_ticket = db.scalar(
            select(Ticket.id).where(
                Ticket.consultation_day_id == day_id,
                Ticket.status.in_(
                    (
                        TicketStatus.APPELE,
                        TicketStatus.EN_CONSULTATION,
                    )
                ),
            )
        )

        if busy_ticket is not None:
            raise ConflictError("Another patient is already called or in consultation")

        now = datetime.now(TZ)

        candidates = db.scalars(
            select(Ticket)
            .where(
                Ticket.consultation_day_id == day_id,
                Ticket.status == TicketStatus.EN_ATTENTE,
            )
            .order_by(Ticket.queue_position)
            .with_for_update()
        ).all()

        next_ticket = next(
            (
                ticket
                for ticket in candidates
                if ticket.available_at is None or _aware(ticket.available_at) <= now
            ),
            None,
        )

        if next_ticket is None:
            raise ConflictError("No available patient in the queue")

        next_ticket.transition_to(TicketStatus.APPELE, actor)
        _recalculate_queue(db, day)

        db.commit()
        db.refresh(next_ticket)
        return next_ticket

    except Exception:
        db.rollback()
        raise


def change_ticket_status(
    db: Session,
    ticket_id: int,
    new_status: TicketStatus,
    actor: User,
) -> Ticket:
    ticket = db.get(Ticket, ticket_id)
    if ticket is None:
        raise NotFoundError("Ticket not found")

    day = _lock_day(db, ticket.consultation_day_id)

    ticket = db.scalar(select(Ticket).where(Ticket.id == ticket_id).with_for_update())
    if ticket is None:
        raise NotFoundError("Ticket not found")

    try:
        ticket.transition_to(new_status, actor)
        _recalculate_queue(db, day)
        db.commit()
        db.refresh(ticket)
        return ticket
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError("The requested status conflicts with the queue") from exc
    except IllegalTransitionError:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise


def set_ticket_delay(
    db: Session,
    ticket_id: int,
    delay_min: int,
    available_at: datetime | None,
) -> Ticket:
    ticket = db.get(Ticket, ticket_id)
    if ticket is None:
        raise NotFoundError("Ticket not found")

    day = _lock_day(db, ticket.consultation_day_id)

    ticket = db.scalar(select(Ticket).where(Ticket.id == ticket_id).with_for_update())
    if ticket is None:
        raise NotFoundError("Ticket not found")

    if ticket.status not in (
        TicketStatus.EN_ATTENTE,
        TicketStatus.APPELE,
    ):
        raise ConflictError("Delay can only be set for waiting or called patients")

    if delay_min < 0:
        raise ConflictError("Delay cannot be negative")

    if available_at is not None:
        ticket.available_at = _aware(available_at)

    ticket.delay_min = delay_min

    try:
        _recalculate_queue(db, day)
        db.commit()
        db.refresh(ticket)
        return ticket
    except Exception:
        db.rollback()
        raise
