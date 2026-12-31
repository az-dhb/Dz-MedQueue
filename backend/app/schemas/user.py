import re

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.models.user import Role


class UserCreate(BaseModel):
    """Patient registration. The role is never chosen by the client."""

    email: EmailStr
    full_name: str = Field(min_length=2, max_length=100)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("full_name")
    @classmethod
    def validate_full_name(cls, value: str) -> str:
        # Normalize repeated and surrounding whitespace.
        value = " ".join(value.split())

        if len(value) < 2:
            raise ValueError("Name must contain at least 2 characters")

        # Allow Unicode letters, spaces, apostrophes and hyphens.
        pattern = r"[^\W\d_]+\.?(?:[ '\u2019-][^\W\d_]+\.?)*"

        if not re.fullmatch(pattern, value, flags=re.UNICODE):
            raise ValueError("Name contains invalid characters")

        return value


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    full_name: str
    role: Role
    is_active: bool
