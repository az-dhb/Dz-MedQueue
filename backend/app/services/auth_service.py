from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.exceptions import EmailAlreadyUsedError, InvalidCredentialsError
from app.core.security import hash_password, verify_password
from app.models.user import Role, User
from app.schemas.user import UserCreate

# Hash factice : on vérifie quand même un mot de passe si l'email est inconnu,
# pour que le temps de réponse ne révèle pas si un compte existe.
_DUMMY_HASH = hash_password("mot-de-passe-factice")


def create_user(
    db: Session, *, email: str, full_name: str, password: str, role: Role
) -> User:
    email = email.strip().lower()
    if db.scalar(select(User).where(User.email == email)) is not None:
        raise EmailAlreadyUsedError
    user = User(
        email=email,
        full_name=full_name.strip(),
        hashed_password=hash_password(password),
        role=role,
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:  # deux inscriptions simultanées avec le même email
        db.rollback()
        raise EmailAlreadyUsedError from None
    db.refresh(user)
    return user


def register_patient(db: Session, data: UserCreate) -> User:
    return create_user(
        db,
        email=data.email,
        full_name=data.full_name,
        password=data.password,
        role=Role.PATIENT,
    )


def authenticate(db: Session, email: str, password: str) -> User:
    user = db.scalar(select(User).where(User.email == email.strip().lower()))
    if user is None:
        verify_password(password, _DUMMY_HASH)
        raise InvalidCredentialsError
    if not verify_password(password, user.hashed_password) or not user.is_active:
        raise InvalidCredentialsError
    return user
