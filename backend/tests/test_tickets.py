from datetime import datetime, time
from zoneinfo import ZoneInfo

import pytest

from app.models.clinic import ConsultationDay, DayStatus, VisitReason
from app.models.user import Role

TZ = ZoneInfo("Africa/Algiers")


@pytest.fixture
def ticket_context(session_factory, make_user):
    doctor_id = make_user("doctor@test.com", Role.MEDECIN)
    secretary_id = make_user("secretary@test.com", Role.SECRETAIRE)
    patient_id = make_user("patient@test.com", Role.PATIENT)
    other_patient_id = make_user("other@test.com", Role.PATIENT)

    with session_factory() as db:
        day = ConsultationDay(
            doctor_id=doctor_id,
            created_by=secretary_id,
            day_date=datetime.now(TZ).date(),
            start_time=time(0, 1),
            end_time=time(23, 59),
            status=DayStatus.OPEN,
        )

        reason = VisitReason(
            code="GENERAL",
            label="General consultation",
            duration_min=20,
            is_priority=False,
        )

        db.add_all([day, reason])
        db.commit()

        context = {
            "day_id": day.id,
            "reason_id": reason.id,
            "doctor_id": doctor_id,
            "secretary_id": secretary_id,
            "patient_id": patient_id,
            "other_patient_id": other_patient_id,
        }

    return context


def create_patient_ticket(client, auth_header, context):
    response = client.post(
        "/tickets",
        headers=auth_header(client, "patient@test.com"),
        json={
            "consultation_day_id": context["day_id"],
            "reason_id": context["reason_id"],
        },
    )

    assert (
        response.status_code == 201
    ), f"Ticket creation failed: HTTP {response.status_code} - {response.text}"
    return response.json()


def test_ticket_creation_returns_qr_but_read_does_not(
    client, auth_header, ticket_context
):
    created = create_patient_ticket(client, auth_header, ticket_context)

    assert created["qr_token"]
    ticket_id = created["id"]

    response = client.get(
        f"/tickets/{ticket_id}",
        headers=auth_header(client, "patient@test.com"),
    )

    assert response.status_code == 200
    assert "qr_token" not in response.json()


def test_patient_cannot_read_another_patients_ticket(
    client, auth_header, ticket_context
):
    created = create_patient_ticket(client, auth_header, ticket_context)

    response = client.get(
        f"/tickets/{created['id']}",
        headers=auth_header(client, "other@test.com"),
    )

    assert response.status_code == 403


def test_staff_can_verify_valid_qr_and_reject_invalid_qr(
    client, auth_header, ticket_context
):
    created = create_patient_ticket(client, auth_header, ticket_context)

    headers = auth_header(client, "secretary@test.com")
    url = f"/tickets/{created['id']}/verify-qr"

    valid_response = client.post(
        url,
        headers=headers,
        json={"token": created["qr_token"]},
    )

    assert valid_response.status_code == 200
    assert valid_response.json() == {
        "valid": True,
        "ticket_id": created["id"],
    }

    invalid_response = client.post(
        url,
        headers=headers,
        json={"token": "invalid-token"},
    )

    assert invalid_response.status_code == 400


def test_patient_cannot_verify_qr(client, auth_header, ticket_context):
    created = create_patient_ticket(client, auth_header, ticket_context)

    response = client.post(
        f"/tickets/{created['id']}/verify-qr",
        headers=auth_header(client, "patient@test.com"),
        json={"token": created["qr_token"]},
    )

    assert response.status_code == 403


def test_illegal_status_transition_returns_409(client, auth_header, ticket_context):
    created = create_patient_ticket(client, auth_header, ticket_context)

    response = client.patch(
        f"/tickets/{created['id']}/status",
        headers=auth_header(client, "secretary@test.com"),
        json={"status": "TERMINE"},
    )

    assert response.status_code == 409
