import enum
from datetime import date, datetime, time

from sqlalchemy import CheckConstraint, Date, DateTime, ForeignKey, String, Time
from sqlalchemy import Enum as SAEnum
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.user import User, utcnow


class DayStatus(enum.StrEnum):
    PLANNED = "PLANNED"
    OPEN = "OPEN"
    CLOSED = "CLOSED"


class Specialty(Base):
    __tablename__ = "specialties"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100), unique=True)
    avg_duration_min: Mapped[int]


class DoctorProfile(Base):
    __tablename__ = "doctor_profiles"

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    specialty_id: Mapped[int] = mapped_column(
        ForeignKey("specialties.id", ondelete="RESTRICT"), index=True
    )
    office_label: Mapped[str] = mapped_column(String(50))

    user: Mapped[User] = relationship(back_populates="doctor_profile")
    specialty: Mapped[Specialty] = relationship()


class VisitReason(Base):
    __tablename__ = "visit_reasons"

    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(30), unique=True)
    label: Mapped[str] = mapped_column(String(100))
    duration_min: Mapped[int]
    is_priority: Mapped[bool] = mapped_column(default=False)


class ConsultationDay(Base):
    __tablename__ = "consultation_days"

    __table_args__ = (
        CheckConstraint(
            "end_time > start_time",
            name="ck_day_hours",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    doctor_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"), index=True
    )
    created_by: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"), index=True
    )
    day_date: Mapped[date] = mapped_column(Date, index=True)
    start_time: Mapped[time] = mapped_column(Time)
    end_time: Mapped[time] = mapped_column(Time)
    status: Mapped[DayStatus] = mapped_column(
        SAEnum(DayStatus, native_enum=False, length=20),
        default=DayStatus.PLANNED,
        index=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow
    )

    doctor: Mapped[User] = relationship(foreign_keys=[doctor_id])
    tickets: Mapped[list["Ticket"]] = relationship(  # noqa: F821
        back_populates="consultation_day",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )

    def is_open(self) -> bool:
        return self.status == DayStatus.OPEN
