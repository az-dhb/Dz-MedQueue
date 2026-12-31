from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.ticket import TicketStatus


class TicketCreate(BaseModel):
    consultation_day_id: int = Field(gt=0)
    reason_id: int = Field(gt=0)
    walk_in_name: str | None = Field(default=None, min_length=2, max_length=100)


class TicketStatusUpdate(BaseModel):
    status: TicketStatus


class TicketDelayUpdate(BaseModel):
    delay_min: int = Field(ge=0)
    available_at: datetime | None = None


class TicketRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    consultation_day_id: int
    patient_id: int | None
    walk_in_name: str | None
    reason_id: int
    ticket_number: int
    status: TicketStatus
    duration_min: int
    queue_position: int
    estimated_time: datetime
    delay_min: int
    available_at: datetime | None
    created_at: datetime
    called_at: datetime | None
    started_at: datetime | None
    ended_at: datetime | None


class QRVerificationRequest(BaseModel):
    token: str = Field(min_length=1, max_length=512)


class TicketCreated(TicketRead):
    qr_token: str
