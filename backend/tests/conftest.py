import os

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.database import Base, get_db
from app.main import app
from app.models.user import Role
from app.services import auth_service

PASSWORD = "Passw0rd!x"


def _get_test_database_url():
    url = os.getenv("TEST_DATABASE_URL")

    if not url:
        return "sqlite://"

    url = url.strip()

    if url.startswith("postgres://"):
        url = url.replace("postgres://", "postgresql+psycopg://", 1)
    elif url.startswith("postgresql://"):
        url = url.replace("postgresql://", "postgresql+psycopg://", 1)

    if not url.startswith("postgresql+psycopg://"):
        raise ValueError(
            "TEST_DATABASE_URL must use PostgreSQL with the psycopg driver"
        )

    return url


@pytest.fixture()
def session_factory():
    url = _get_test_database_url()

    if url == "sqlite://":
        engine = create_engine(
            url,
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
    else:
        engine = create_engine(url, pool_pre_ping=True)

    # Each test starts with a clean, isolated set of application tables.
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)

    yield sessionmaker(bind=engine, autoflush=False)

    Base.metadata.drop_all(engine)
    engine.dispose()


@pytest.fixture()
def client(session_factory):
    def override_get_db():
        with session_factory() as db:
            yield db

    app.dependency_overrides[get_db] = override_get_db
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture()
def make_user(session_factory):
    def _make(email="user@example.com", role=Role.PATIENT, is_active=True) -> int:
        with session_factory() as db:
            user = auth_service.create_user(
                db, email=email, full_name="Test User", password=PASSWORD, role=role
            )
            user_id = user.id
            if not is_active:
                user.is_active = False
                db.commit()
        return user_id

    return _make


@pytest.fixture()
def auth_header():
    def _header(client: TestClient, email: str) -> dict[str, str]:
        response = client.post(
            "/auth/login", data={"username": email, "password": PASSWORD}
        )
        assert response.status_code == 200
        return {"Authorization": f"Bearer {response.json()['access_token']}"}

    return _header
