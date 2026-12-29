"""Commandes d'administration.

Exemple (depuis le dossier backend) :
    python -m app.cli create-user --email secretaire@cabinet.dz --name "Amina B." --role SECRETAIRE
"""

import argparse
import getpass
import sys

from pydantic import EmailStr, TypeAdapter, ValidationError

from app import models  # noqa: F401
from app.core.database import Base, SessionLocal, engine
from app.core.exceptions import EmailAlreadyUsedError
from app.models.user import Role
from app.services import auth_service


def create_user_command(args: argparse.Namespace) -> None:
    try:
        email = TypeAdapter(EmailStr).validate_python(args.email)
    except ValidationError:
        sys.exit("Email invalide.")

    password = getpass.getpass("Mot de passe (8 caractères minimum) : ")
    if len(password) < 8:
        sys.exit("Mot de passe trop court.")
    if password != getpass.getpass("Confirmer le mot de passe : "):
        sys.exit("Les mots de passe ne correspondent pas.")

    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        try:
            user = auth_service.create_user(
                db,
                email=email,
                full_name=args.name,
                password=password,
                role=Role(args.role),
            )
        except EmailAlreadyUsedError:
            sys.exit("Cet email est déjà utilisé.")
    print(f"Compte créé : {user.email} ({user.role.value})")


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="python -m app.cli")
    sub = parser.add_subparsers(dest="command", required=True)

    create = sub.add_parser(
        "create-user", help="Créer un compte (secrétaire, médecin...)"
    )
    create.add_argument("--email", required=True)
    create.add_argument("--name", required=True)
    create.add_argument("--role", required=True, choices=[r.value for r in Role])
    create.set_defaults(func=create_user_command)

    args = parser.parse_args(argv)
    args.func(args)


if __name__ == "__main__":
    main()
