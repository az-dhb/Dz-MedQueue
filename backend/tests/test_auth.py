from datetime import datetime, timedelta, timezone

import jwt

from app.core.config import settings
from app.models.user import Role, User
from tests.conftest import PASSWORD

REGISTER = {
    "email": "Patient@Example.com",
    "full_name": "Karim B.",
    "password": PASSWORD,
}


def test_register_creates_patient(client):
    response = client.post("/auth/register", json=REGISTER)
    assert response.status_code == 201
    body = response.json()
    assert body["email"] == "patient@example.com"  # normalisé en minuscules
    assert body["role"] == "PATIENT"
    assert "password" not in body and "hashed_password" not in body


def test_register_ignores_role_sent_by_client(client):
    response = client.post("/auth/register", json={**REGISTER, "role": "MEDECIN"})
    assert response.status_code == 201
    assert response.json()["role"] == "PATIENT"


def test_register_duplicate_email_is_409(client):
    client.post("/auth/register", json=REGISTER)
    other_case = {**REGISTER, "email": "PATIENT@example.COM"}
    assert client.post("/auth/register", json=other_case).status_code == 409


def test_register_rejects_short_password_and_bad_email(client):
    assert (
        client.post(
            "/auth/register", json={**REGISTER, "password": "short"}
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/auth/register", json={**REGISTER, "email": "pas-un-email"}
        ).status_code
        == 422
    )


def test_password_is_hashed_in_database(client, session_factory):
    client.post("/auth/register", json=REGISTER)
    with session_factory() as db:
        user = db.query(User).one()
        assert user.hashed_password != PASSWORD
        assert user.hashed_password.startswith("$argon2")


def test_login_success_returns_bearer_token(client, make_user):
    make_user("a@example.com")
    response = client.post(
        "/auth/login", data={"username": "a@example.com", "password": PASSWORD}
    )
    assert response.status_code == 200
    assert response.json()["token_type"] == "bearer"
    assert response.json()["access_token"]


def test_login_failures_share_the_same_message(client, make_user):
    make_user("a@example.com")
    wrong_password = client.post(
        "/auth/login",
        data={"username": "a@example.com", "password": "mauvais-mot-de-passe"},
    )
    unknown_email = client.post(
        "/auth/login", data={"username": "inconnu@example.com", "password": PASSWORD}
    )
    assert wrong_password.status_code == unknown_email.status_code == 401
    assert wrong_password.json() == unknown_email.json()


def test_inactive_account_cannot_login(client, make_user):
    make_user("off@example.com", is_active=False)
    response = client.post(
        "/auth/login", data={"username": "off@example.com", "password": PASSWORD}
    )
    assert response.status_code == 401


def test_me_with_valid_token(client, make_user, auth_header):
    make_user("a@example.com", role=Role.SECRETAIRE)
    response = client.get("/auth/me", headers=auth_header(client, "a@example.com"))
    assert response.status_code == 200
    assert response.json()["email"] == "a@example.com"
    assert response.json()["role"] == "SECRETAIRE"


def test_me_without_token_is_401(client):
    assert client.get("/auth/me").status_code == 401


def test_me_with_garbage_token_is_401(client):
    response = client.get(
        "/auth/me", headers={"Authorization": "Bearer nimporte.quoi.ici"}
    )
    assert response.status_code == 401


def test_me_with_expired_token_is_401(client, make_user):
    user_id = make_user("a@example.com")
    expired = jwt.encode(
        {"sub": str(user_id), "exp": datetime.now(timezone.utc) - timedelta(minutes=1)},
        settings.secret_key,
        algorithm=settings.jwt_algorithm,
    )
    assert (
        client.get(
            "/auth/me", headers={"Authorization": f"Bearer {expired}"}
        ).status_code
        == 401
    )


def test_me_with_token_signed_by_wrong_key_is_401(client, make_user):
    user_id = make_user("a@example.com")
    forged = jwt.encode(
        {"sub": str(user_id), "exp": datetime.now(timezone.utc) + timedelta(minutes=5)},
        "une-autre-cle-secrete-completement-differente-123",
        algorithm=settings.jwt_algorithm,
    )
    assert (
        client.get(
            "/auth/me", headers={"Authorization": f"Bearer {forged}"}
        ).status_code
        == 401
    )


def test_token_of_deactivated_user_is_rejected(
    client, make_user, auth_header, session_factory
):
    make_user("a@example.com")
    headers = auth_header(client, "a@example.com")
    with session_factory() as db:
        db.query(User).one().is_active = False
        db.commit()
    assert client.get("/auth/me", headers=headers).status_code == 401
