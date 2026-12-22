from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Configuration lue depuis les variables d'environnement (jamais en dur)."""

    app_name: str = "DZ-MedQueue API"
    environment: str = "development"
    # URLs du frontend autorisées par CORS, séparées par des virgules
    cors_origins: str = "http://localhost:5173,http://localhost:3000"

    # Lit ../.env (racine du dépôt) puis .env (dossier backend), le second prime
    model_config = SettingsConfigDict(env_file=("../.env", ".env"), extra="ignore")

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


settings = Settings()
