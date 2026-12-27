from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import models  # noqa: F401  (enregistre les tables dans Base.metadata)
from app.core.config import settings
from app.routes import auth, health

app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    description="File d'attente intelligente pour cabinets médicaux.",
)

# CORS strict : uniquement le frontend déployé et les URLs locales de développement
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(auth.router)
