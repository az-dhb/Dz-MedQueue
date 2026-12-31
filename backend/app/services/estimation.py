"""Recalcul en cascade des heures estimées (BR-02). Fonction pure, sans base.

Toutes les dates passées doivent avoir un fuseau horaire.
"""

from dataclasses import dataclass
from datetime import datetime, timedelta

from app.models.ticket import TicketStatus


@dataclass(frozen=True)
class QueueTicket:
    id: int
    ticket_number: int
    status: TicketStatus
    duration_min: int
    is_priority: bool = False
    delay_min: int = 0
    started_at: datetime | None = None
    available_at: datetime | None = None


@dataclass(frozen=True)
class Estimate:
    ticket_id: int
    queue_position: int
    estimated_time: datetime


@dataclass(frozen=True)
class CascadeResult:
    estimates: list[Estimate]
    overflow: bool  # au moins un passage prévu après la fin de journée


def estimate_cascade(
    tickets: list[QueueTicket],
    *,
    now: datetime,
    day_start: datetime,
    day_end: datetime,
) -> CascadeResult:
    """Estimate consultation times while respecting priority and delays."""

    if any(value.tzinfo is None for value in (now, day_start, day_end)):
        raise ValueError("All dates must have a timezone")

    if day_end <= day_start:
        raise ValueError("Day end must be after day start")

    reference = max(now, day_start)

    for ticket in tickets:
        if ticket.status == TicketStatus.EN_CONSULTATION:
            if ticket.started_at is None:
                raise ValueError(f"Ticket {ticket.id} en consultation sans started_at")

            if ticket.started_at.tzinfo is None:
                raise ValueError(f"Ticket {ticket.id} has a naive started_at")

            reference = max(
                reference,
                ticket.started_at + timedelta(minutes=ticket.duration_min),
            )

    queue = sorted(
        (
            ticket
            for ticket in tickets
            if ticket.status
            in (
                TicketStatus.APPELE,
                TicketStatus.EN_ATTENTE,
            )
        ),
        key=lambda ticket: (
            ticket.status != TicketStatus.APPELE,
            not ticket.is_priority,
            ticket.ticket_number,
        ),
    )

    estimates = []

    for position, ticket in enumerate(queue, start=1):
        if ticket.duration_min <= 0 or ticket.delay_min < 0:
            raise ValueError(f"Invalid duration or delay for ticket {ticket.id}")

        start = reference + timedelta(minutes=ticket.delay_min)

        if ticket.available_at is not None:
            if ticket.available_at.tzinfo is None:
                raise ValueError(f"Ticket {ticket.id} has a naive available_at")

            start = max(start, ticket.available_at)

        estimates.append(
            Estimate(
                ticket_id=ticket.id,
                queue_position=position,
                estimated_time=start,
            )
        )

        reference = start + timedelta(minutes=ticket.duration_min)

    return CascadeResult(
        estimates=estimates,
        overflow=any(estimate.estimated_time > day_end for estimate in estimates),
    )
