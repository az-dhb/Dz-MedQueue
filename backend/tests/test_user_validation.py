import pytest
from pydantic import ValidationError

from app.schemas.user import UserCreate


def make_user_data(name):
    return UserCreate(
        email="test@example.com",
        full_name=name,
        password="Password123!",
    )


@pytest.mark.parametrize(
    "name",
    [
        "John Smith",
        "Jean-Pierre",
        "O'Connor",
        "Émile Zola",
        "محمد أمين",
    ],
)
def test_valid_names_are_accepted(name):
    user = make_user_data(name)
    assert user.full_name == name


@pytest.mark.parametrize(
    "name",
    [
        "  ",
        "123456",
        "John123",
        "!!!",
        "John@Smith",
        "John--Smith",
        "-John",
    ],
)
def test_invalid_names_are_rejected(name):
    with pytest.raises(ValidationError):
        make_user_data(name)


def test_name_whitespace_is_normalized():
    user = make_user_data("  John   Smith  ")
    assert user.full_name == "John Smith"
