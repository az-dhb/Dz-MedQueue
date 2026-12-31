import pytest
from pydantic import ValidationError

from app.core.config import DEV_SECRET_KEY, Settings


def test_invalid_environment_is_rejected():
    with pytest.raises(ValidationError):
        Settings(environment="invalid")


def test_production_rejects_default_secret():
    with pytest.raises(ValidationError):
        Settings(
            environment="production",
            secret_key=DEV_SECRET_KEY,
            database_url="postgresql://user:pass@localhost/db",
        )


def test_production_rejects_short_secret():
    with pytest.raises(ValidationError):
        Settings(
            environment="production",
            secret_key="too-short",
            database_url="postgresql://user:pass@localhost/db",
        )


def test_production_rejects_sqlite():
    with pytest.raises(ValidationError):
        Settings(
            environment="production",
            secret_key="a" * 40,
            database_url="sqlite:///./test.db",
        )


def test_production_accepts_valid_configuration():
    settings = Settings(
        environment="production",
        secret_key="a" * 40,
        database_url="postgresql://user:pass@localhost/db",
    )

    assert settings.environment == "production"
