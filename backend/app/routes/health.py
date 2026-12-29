from fastapi import APIRouter

from app.schemas.health import HealthResponse

router = APIRouter(tags=["Health"])


@router.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    """Route légère pour réveiller le serveur (cold start de Render) et vérifier qu'il répond."""
    return HealthResponse(status="ok")
