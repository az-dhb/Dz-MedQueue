from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

DEV_SECRET_KEY = "dev-only-secret-key-change-me-0123456789"
ALLOWED_ENVIRONMENTS = {"development", "staging", "production", "test"}
POSTGRES_SCHEMES = (
    "postgresql://",
    "postgresql+psycopg://",
)


class Settings(BaseSettings):
    """Configuration lue depuis les variables d'environnement (jamais en dur)."""

    app_name: str = "DZ-MedQueue API"
    environment: str = "development"
    # URLs du frontend autorisées par CORS, séparées par des virgules
    cors_origins: str = "http://localhost:5173,http://localhost:3000,https://dz-med-queue.vercel.app"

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

    @field_validator("environment", mode="before")
    @classmethod
    def normalize_and_validate_environment(cls, value: object) -> str:
        if not isinstance(value, str):
            raise ValueError("ENVIRONMENT doit être une chaîne de caractères")
        normalized = value.strip().lower()
        if normalized not in ALLOWED_ENVIRONMENTS:
            allowed = ", ".join(sorted(ALLOWED_ENVIRONMENTS))
            raise ValueError(
                f"ENVIRONMENT invalide '{value}'. Valeurs autorisées : {allowed}"
            )
        return normalized

    @model_validator(mode="after")
    def validate_production_security(self) -> "Settings":
        if self.environment != "production":
            return self

        secret = self.secret_key.strip()
        if not secret or secret == DEV_SECRET_KEY:
            raise ValueError("SECRET_KEY doit être défini en production")
        if len(secret) < 32:
            raise ValueError(
                "SECRET_KEY doit contenir au moins 32 caractères en production"
            )

        db_url = self.database_url.strip().lower()
        if not db_url.startswith(POSTGRES_SCHEMES):
            raise ValueError("DATABASE_URL doit utiliser PostgreSQL en production")

        return self


settings = Settings()
