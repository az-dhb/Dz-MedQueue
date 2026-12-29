from typing import Annotated

import pytest
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient

from app.core.database import get_db
from app.core.dependencies import require_role
from app.models.user import Role, User

# Mini-application de test avec une route réservée au personnel du cabinet
rbac_app = FastAPI()


@rbac_app.get("/staff-only")
def staff_only(
    user: Annotated[User, Depends(require_role(Role.SECRETAIRE, Role.MEDECIN))]
):
    return {"role": user.role}


@rbac_app.get("/doctor-only")
def doctor_only(user: Annotated[User, Depends(require_role(Role.MEDECIN))]):
    return {"role": user.role}


@pytest.fixture()
def rbac_client(session_factory, client):
    """Même base que `client`, mais sur la mini-application rbac_app."""

    def override_get_db():
        with session_factory() as db:
            yield db

    rbac_app.dependency_overrides[get_db] = override_get_db
    yield TestClient(rbac_app)
    rbac_app.dependency_overrides.clear()


def test_anonymous_gets_401(rbac_client):
    assert rbac_client.get("/staff-only").status_code == 401


@pytest.mark.parametrize(
    ("role", "path", "expected"),
    [
        (Role.PATIENT, "/staff-only", 403),
        (Role.SECRETAIRE, "/staff-only", 200),
        (Role.MEDECIN, "/staff-only", 200),
        (Role.PATIENT, "/doctor-only", 403),
        (Role.SECRETAIRE, "/doctor-only", 403),
        (Role.MEDECIN, "/doctor-only", 200),
    ],
)
def test_role_access_matrix(
    rbac_client, client, make_user, auth_header, role, path, expected
):
    make_user("u@example.com", role=role)
    headers = auth_header(client, "u@example.com")
    assert rbac_client.get(path, headers=headers).status_code == expected
