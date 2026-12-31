from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import models  # noqa: F401
from app.core.config import settings
from app.core.exception_handlers import register_exception_handlers
from app.routes import auth, days, health, tickets

app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    description="File d'attente intelligente pour cabinets médicaux.",
)
register_exception_handlers(app)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(auth.router)
app.include_router(days.router)
app.include_router(tickets.router)
