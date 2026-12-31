import enum
from datetime import datetime

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    String,
    UniqueConstraint,
    text,
)
from sqlalchemy import Enum as SAEnum
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.clinic import ConsultationDay, VisitReason
from app.models.user import User, utcnow


class TicketStatus(enum.StrEnum):
    EN_ATTENTE = "EN_ATTENTE"
    APPELE = "APPELE"
    EN_CONSULTATION = "EN_CONSULTATION"
    TERMINE = "TERMINE"
    ABSENT = "ABSENT"


ALLOWED_TRANSITIONS = {
    TicketStatus.EN_ATTENTE: {TicketStatus.APPELE, TicketStatus.ABSENT},
    TicketStatus.APPELE: {TicketStatus.EN_CONSULTATION, TicketStatus.ABSENT},
    TicketStatus.EN_CONSULTATION: {TicketStatus.TERMINE},
    TicketStatus.TERMINE: set(),
    TicketStatus.ABSENT: set(),
}

_ACTIVE = text("status IN ('EN_ATTENTE', 'APPELE', 'EN_CONSULTATION')")
_STATUS = SAEnum(TicketStatus, native_enum=False, length=20)


class IllegalTransitionError(Exception):
    """À traduire en HTTP 409 par la couche routes."""


class Ticket(Base):
    __tablename__ = "tickets"
    __table_args__ = (
        UniqueConstraint(
            "consultation_day_id", "ticket_number", name="uq_ticket_number"
        ),
        CheckConstraint(
            "patient_id IS NOT NULL OR walk_in_name IS NOT NULL",
            name="ck_ticket_holder",
        ),
        Index(
            "uq_active_ticket_per_patient",
            "consultation_day_id",
            "patient_id",
            unique=True,
            postgresql_where=_ACTIVE,
            sqlite_where=_ACTIVE,
        ),
        Index(
            "uq_one_consultation_per_day",
            "consultation_day_id",
            unique=True,
            postgresql_where=text("status = 'EN_CONSULTATION'"),
            sqlite_where=text("status = 'EN_CONSULTATION'"),
        ),
        CheckConstraint(
            "duration_min > 0 AND delay_min >= 0",
            name="ck_ticket_duration",
        ),
        CheckConstraint(
            "status IN ('EN_ATTENTE','APPELE','EN_CONSULTATION','TERMINE','ABSENT')",
            name="ck_ticket_status",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    consultation_day_id: Mapped[int] = mapped_column(
        ForeignKey("consultation_days.id", ondelete="CASCADE"), index=True
    )
    patient_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"), index=True
    )
    walk_in_name: Mapped[str | None] = mapped_column(String(100))
    reason_id: Mapped[int] = mapped_column(
        ForeignKey("visit_reasons.id", ondelete="RESTRICT"), index=True
    )
    ticket_number: Mapped[int]
    status: Mapped[TicketStatus] = mapped_column(
        _STATUS, default=TicketStatus.EN_ATTENTE, index=True
    )
    duration_min: Mapped[int]
    queue_position: Mapped[int]
    estimated_time: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    delay_min: Mapped[int] = mapped_column(default=0, server_default="0")
    available_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    qr_token: Mapped[str] = mapped_column(String(255), unique=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow
    )
    called_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    consultation_day: Mapped[ConsultationDay] = relationship(back_populates="tickets")
    patient: Mapped[User | None] = relationship()
    reason: Mapped[VisitReason] = relationship()
    history: Mapped[list["TicketStatusHistory"]] = relationship(
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="TicketStatusHistory.id",
    )

    def can_transition_to(self, new_status: TicketStatus) -> bool:
        return new_status in ALLOWED_TRANSITIONS[self.status]

    def transition_to(self, new_status: TicketStatus, actor: User) -> None:
        if not self.can_transition_to(new_status):
            raise IllegalTransitionError(f"{self.status} -> {new_status}")
        now = utcnow()
        self.history.append(
            TicketStatusHistory(
                from_status=self.status,
                to_status=new_status,
                changed_by=actor.id,
                changed_at=now,
            )
        )
        self.status = new_status
        if new_status == TicketStatus.APPELE:
            self.called_at = now
        elif new_status == TicketStatus.EN_CONSULTATION:
            self.started_at = now
        elif new_status == TicketStatus.TERMINE:
            self.ended_at = now

    def is_late(self) -> bool:
        return self.delay_min > 0


class TicketStatusHistory(Base):
    __tablename__ = "ticket_status_history"

    id: Mapped[int] = mapped_column(primary_key=True)
    ticket_id: Mapped[int] = mapped_column(
        ForeignKey("tickets.id", ondelete="CASCADE"), index=True
    )
    from_status: Mapped[TicketStatus | None] = mapped_column(_STATUS)
    to_status: Mapped[TicketStatus] = mapped_column(_STATUS)
    changed_by: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"), index=True
    )
    changed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow
    )
