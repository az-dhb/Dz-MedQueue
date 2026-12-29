class EmailAlreadyUsedError(Exception):
    """Un compte existe déjà avec cet email."""


class InvalidCredentialsError(Exception):
    """Email ou mot de passe incorrect, ou compte désactivé."""
