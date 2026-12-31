from datetime import date, time

from pydantic import BaseModel, ConfigDict, Field

from app.models.clinic import DayStatus


class ConsultationDayCreate(BaseModel):
    doctor_id: int = Field(gt=0)
    day_date: date
    start_time: time
    end_time: time


class ConsultationDayStatusUpdate(BaseModel):
    status: DayStatus


class ConsultationDayRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    doctor_id: int
    created_by: int
    day_date: date
    start_time: time
    end_time: time
    status: DayStatus


class VisitReasonRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    label: str
    duration_min: int
    is_priority: bool
