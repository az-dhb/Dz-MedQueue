import hmac

from fastapi import APIRouter, HTTPException

from app.core.database import DbSession
from app.core.dependencies import CurrentUser
from app.core.security import verify_qr_token
from app.models import IllegalTransitionError, Role, Ticket, User
from app.schemas.tickets import (
    QRVerificationRequest,
    TicketCreate,
    TicketCreated,
    TicketDelayUpdate,
    TicketRead,
    TicketStatusUpdate,
)
from app.services import ticket_service
from app.services.ticket_service import (
    ConflictError,
    NotFoundError,
    TicketServiceError,
)

router = APIRouter(prefix="/tickets", tags=["Tickets"])


def require_staff(user: User) -> None:
    if user.role not in (Role.MEDECIN, Role.SECRETAIRE):
        raise HTTPException(status_code=403, detail="Staff access required")


def verify_day_access(db, day_id: int, user: User) -> None:
    from app.models import ConsultationDay

    day = db.get(ConsultationDay, day_id)
    if day is None:
        raise HTTPException(status_code=404, detail="Consultation day not found")

    if user.role == Role.MEDECIN and day.doctor_id != user.id:
        raise HTTPException(status_code=403, detail="You cannot access this queue")


def handle_service_error(exc: Exception) -> None:
    if isinstance(exc, NotFoundError):
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    if isinstance(exc, ConflictError):
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    if isinstance(exc, TicketServiceError):
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    raise exc


@router.post("", response_model=TicketCreated, status_code=201)
def create_ticket(data: TicketCreate, db: DbSession, user: CurrentUser):
    try:
        return ticket_service.create_ticket(
            db=db,
            actor=user,
            consultation_day_id=data.consultation_day_id,
            reason_id=data.reason_id,
            walk_in_name=data.walk_in_name,
        )
    except TicketServiceError as exc:
        handle_service_error(exc)


@router.get("/queue/{day_id}", response_model=list[TicketRead])
def view_queue(day_id: int, db: DbSession, user: CurrentUser):
    require_staff(user)
    verify_day_access(db, day_id, user)

    try:
        return ticket_service.get_queue(db, day_id)
    except TicketServiceError as exc:
        handle_service_error(exc)


@router.post(
    "/queue/{day_id}/call-next",
    response_model=TicketRead,
)
def call_next(day_id: int, db: DbSession, user: CurrentUser):
    require_staff(user)
    verify_day_access(db, day_id, user)

    try:
        return ticket_service.call_next_patient(db, day_id, user)
    except TicketServiceError as exc:
        handle_service_error(exc)


@router.get("/{ticket_id}", response_model=TicketRead)
def read_ticket(ticket_id: int, db: DbSession, user: CurrentUser):
    ticket = db.get(Ticket, ticket_id)

    if ticket is None:
        raise HTTPException(status_code=404, detail="Ticket not found")

    if user.role == Role.PATIENT and ticket.patient_id != user.id:
        raise HTTPException(status_code=403, detail="You cannot access this ticket")

    if user.role == Role.MEDECIN:
        verify_day_access(db, ticket.consultation_day_id, user)

    return ticket


@router.patch("/{ticket_id}/status", response_model=TicketRead)
def update_ticket_status(
    ticket_id: int,
    data: TicketStatusUpdate,
    db: DbSession,
    user: CurrentUser,
):
    require_staff(user)

    ticket = db.get(Ticket, ticket_id)
    if ticket is None:
        raise HTTPException(status_code=404, detail="Ticket not found")

    verify_day_access(db, ticket.consultation_day_id, user)

    try:
        return ticket_service.change_ticket_status(db, ticket_id, data.status, user)
    except IllegalTransitionError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except TicketServiceError as exc:
        handle_service_error(exc)


@router.patch("/{ticket_id}/delay", response_model=TicketRead)
def update_ticket_delay(
    ticket_id: int,
    data: TicketDelayUpdate,
    db: DbSession,
    user: CurrentUser,
):
    require_staff(user)

    ticket = db.get(Ticket, ticket_id)
    if ticket is None:
        raise HTTPException(status_code=404, detail="Ticket not found")

    verify_day_access(db, ticket.consultation_day_id, user)

    try:
        return ticket_service.set_ticket_delay(
            db,
            ticket_id,
            data.delay_min,
            data.available_at,
        )
    except TicketServiceError as exc:
        handle_service_error(exc)


@router.post("/{ticket_id}/verify-qr")
def verify_ticket_qr(
    ticket_id: int,
    data: QRVerificationRequest,
    db: DbSession,
    user: CurrentUser,
):
    require_staff(user)

    ticket = db.get(Ticket, ticket_id)

    if ticket is None:
        raise HTTPException(
            status_code=404,
            detail="Ticket not found",
        )

    verify_day_access(db, ticket.consultation_day_id, user)

    if (
        not ticket.qr_token
        or not hmac.compare_digest(data.token, ticket.qr_token)
        or not verify_qr_token(data.token, ticket_id)
    ):
        raise HTTPException(
            status_code=400,
            detail="Invalid QR code",
        )

    return {
        "valid": True,
        "ticket_id": ticket.id,
    }
