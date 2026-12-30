from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

DEV_SECRET_KEY = "dev-only-secret-key-change-me-0123456789"


class Settings(BaseSettings):
    """Configuration lue depuis les variables d'environnement (jamais en dur)."""

    app_name: str = "DZ-MedQueue API"
    environment: str = "development"
    # URLs du frontend autorisées par CORS, séparées par des virgules
    cors_origins: str = "http://localhost:5173,http://localhost:3000"

    database_url: str = "sqlite:///./medqueue.db"

    secret_key: str = DEV_SECRET_KEY
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 30

    # Mot de passe des comptes de démonstration (script app.seed uniquement)
    seed_password: str = ""

    # Lit ../.env (racine du dépôt) puis .env (dossier backend), le second prime
    model_config = SettingsConfigDict(env_file=("../.env", ".env"), extra="ignore")

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @model_validator(mode="after")
    def forbid_dev_secret_in_production(self) -> "Settings":
        if self.environment == "production" and self.secret_key == DEV_SECRET_KEY:
            raise ValueError("SECRET_KEY doit être défini en production")
        return self


settings = Settings()
