"""Couche Models : tables de la base de données (SQLAlchemy)."""

from app.models.clinic import (
    ConsultationDay,
    DayStatus,
    DoctorProfile,
    Specialty,
    VisitReason,
)
from app.models.ticket import (
    IllegalTransitionError,
    Ticket,
    TicketStatus,
    TicketStatusHistory,
)
from app.models.user import Role, User

__all__ = [
    "ConsultationDay",
    "DayStatus",
    "DoctorProfile",
    "IllegalTransitionError",
    "Role",
    "Specialty",
    "Ticket",
    "TicketStatus",
    "TicketStatusHistory",
    "User",
    "VisitReason",
]
