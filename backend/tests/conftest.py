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


@pytest.fixture()
def session_factory():
    """Base SQLite en mémoire, neuve pour chaque test."""
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    yield sessionmaker(bind=engine, autoflush=False)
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
