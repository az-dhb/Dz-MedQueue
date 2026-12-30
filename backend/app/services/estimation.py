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
    """Estime l'heure de passage des tickets en attente ou appelés.

    Ordre : patient appelé, puis urgences, puis ordre d'arrivée.
    Un retard (delay_min) décale ce patient et tous les suivants.
    Les tickets en consultation, terminés ou absents ne sont pas renvoyés.
    """
    reference = max(now, day_start)
    for t in tickets:
        if t.status == TicketStatus.EN_CONSULTATION:
            if t.started_at is None:
                raise ValueError(f"Ticket {t.id} en consultation sans started_at")
            reference = max(reference, t.started_at + timedelta(minutes=t.duration_min))

    queue = sorted(
        (
            t
            for t in tickets
            if t.status in (TicketStatus.APPELE, TicketStatus.EN_ATTENTE)
        ),
        key=lambda t: (
            t.status != TicketStatus.APPELE,
            not t.is_priority,
            t.ticket_number,
        ),
    )

    estimates = []
    for position, t in enumerate(queue, start=1):
        start = reference + timedelta(minutes=t.delay_min)
        estimates.append(Estimate(t.id, position, start))
        reference = start + timedelta(minutes=t.duration_min)

    return CascadeResult(estimates, any(e.estimated_time > day_end for e in estimates))
