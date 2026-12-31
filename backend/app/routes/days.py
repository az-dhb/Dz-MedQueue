from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select

from app.core.database import DbSession
from app.core.dependencies import CurrentUser
from app.models import (
    ConsultationDay,
    DayStatus,
    Role,
    User,
    VisitReason,
)
from app.schemas.days import (
    ConsultationDayCreate,
    ConsultationDayRead,
    ConsultationDayStatusUpdate,
    VisitReasonRead,
)

router = APIRouter(prefix="/days", tags=["Consultation Days"])


def require_staff(user: User) -> None:
    if user.role not in (Role.MEDECIN, Role.SECRETAIRE):
        raise HTTPException(status_code=403, detail="Staff access required")


@router.get("", response_model=list[ConsultationDayRead])
def list_days(db: DbSession, user: CurrentUser):
    query = select(ConsultationDay).order_by(ConsultationDay.day_date)

    if user.role == Role.PATIENT:
        query = query.where(ConsultationDay.status == DayStatus.OPEN)
    elif user.role == Role.MEDECIN:
        query = query.where(ConsultationDay.doctor_id == user.id)

    return list(db.scalars(query).all())


@router.post(
    "",
    response_model=ConsultationDayRead,
    status_code=status.HTTP_201_CREATED,
)
def create_day(
    data: ConsultationDayCreate,
    db: DbSession,
    user: CurrentUser,
):
    require_staff(user)

    doctor = db.get(User, data.doctor_id)
    if doctor is None or doctor.role != Role.MEDECIN:
        raise HTTPException(status_code=404, detail="Doctor not found")

    if user.role == Role.MEDECIN and user.id != doctor.id:
        raise HTTPException(status_code=403, detail="You can only manage your own days")

    if data.end_time <= data.start_time:
        raise HTTPException(status_code=422, detail="End time must be after start time")

    existing = db.scalar(
        select(ConsultationDay).where(
            ConsultationDay.doctor_id == doctor.id,
            ConsultationDay.day_date == data.day_date,
        )
    )
    if existing:
        raise HTTPException(status_code=409, detail="Consultation day already exists")

    day = ConsultationDay(
        doctor_id=doctor.id,
        created_by=user.id,
        day_date=data.day_date,
        start_time=data.start_time,
        end_time=data.end_time,
        status=DayStatus.PLANNED,
    )

    db.add(day)
    db.commit()
    db.refresh(day)
    return day


@router.patch("/{day_id}/status", response_model=ConsultationDayRead)
def update_day_status(
    day_id: int,
    data: ConsultationDayStatusUpdate,
    db: DbSession,
    user: CurrentUser,
):
    require_staff(user)

    day = db.get(ConsultationDay, day_id)
    if day is None:
        raise HTTPException(status_code=404, detail="Consultation day not found")

    if user.role == Role.MEDECIN and day.doctor_id != user.id:
        raise HTTPException(status_code=403, detail="You cannot manage this day")

    if day.status == DayStatus.CLOSED and data.status != DayStatus.CLOSED:
        raise HTTPException(status_code=409, detail="Closed days cannot be reopened")

    day.status = data.status
    db.commit()
    db.refresh(day)
    return day


@router.get("/visit-reasons", response_model=list[VisitReasonRead])
def list_visit_reasons(db: DbSession, user: CurrentUser):
    return list(db.scalars(select(VisitReason).order_by(VisitReason.label)).all())
