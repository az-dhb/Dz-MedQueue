import logging

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from sqlalchemy.exc import InterfaceError, OperationalError, SQLAlchemyError

from app.services.ticket_service import (
    ConflictError,
    NotFoundError,
    TicketServiceError,
)

logger = logging.getLogger(__name__)


async def database_unavailable_handler(
    request: Request, exc: SQLAlchemyError
) -> JSONResponse:
    logger.error("Database unavailable: %s", type(exc).__name__)

    return JSONResponse(
        status_code=503,
        content={"detail": "Database temporarily unavailable. Please try again."},
    )


async def database_error_handler(
    request: Request, exc: SQLAlchemyError
) -> JSONResponse:
    logger.exception("Unexpected database error")

    return JSONResponse(
        status_code=500,
        content={"detail": "An internal database error occurred."},
    )


def register_exception_handlers(app: FastAPI) -> None:
    app.add_exception_handler(OperationalError, database_unavailable_handler)
    app.add_exception_handler(InterfaceError, database_unavailable_handler)
    app.add_exception_handler(SQLAlchemyError, database_error_handler)
    app.add_exception_handler(TicketServiceError, ticket_service_error_handler)


async def ticket_service_error_handler(
    request: Request, exc: TicketServiceError
) -> JSONResponse:
    if isinstance(exc, NotFoundError):
        status_code = 404
    elif isinstance(exc, ConflictError):
        status_code = 409
    else:
        status_code = 400

    return JSONResponse(
        status_code=status_code,
        content={"detail": str(exc)},
    )
