import logging
from contextlib import asynccontextmanager
from pathlib import Path

from alembic.config import Config
from alembic.script import ScriptDirectory
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.config import BACKEND_DIR, get_settings
from app.database import open_existing_database
from app.demo import DEMO_CONTENT
from app.auth_api import router as auth_router
from app.backup import BackupWorker, app_run_lock
from app.backup_api import router as backup_router
from app.content_api import router as content_router
from app.knowledge_api import router as knowledge_router
from app.vocab_api import router as vocabulary_router

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
logger = logging.getLogger("english_workspace")

@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    with app_run_lock(settings):
        worker = BackupWorker(settings)
        worker.start()
        try:
            yield
        finally:
            worker.stop()


app = FastAPI(title="English Workspace Foundation API", version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[get_settings().cors_origin],
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)
app.include_router(auth_router)
app.include_router(backup_router)
app.include_router(content_router)
app.include_router(knowledge_router)
app.include_router(vocabulary_router)


def expected_revision() -> str:
    config = Config(str(Path(BACKEND_DIR) / "alembic.ini"))
    return ScriptDirectory.from_config(config).get_current_head() or ""


@app.get("/api/health")
def health() -> JSONResponse:
    database = "unavailable"
    migration = "unknown"
    engine = None
    try:
        # A missing database is reported, never silently recreated empty (constitution V).
        engine = open_existing_database(get_settings().resolved_database_path())
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
            database = "connected"
            revision = connection.execute(text("SELECT version_num FROM alembic_version")).scalar_one_or_none()
            migration = "current" if revision == expected_revision() else "pending"
    except SQLAlchemyError:
        logger.exception("Database health check failed")
        if database == "connected":
            migration = "pending"
    except OSError:
        logger.exception("Database path unavailable")
    finally:
        if engine is not None:
            engine.dispose()
    healthy = database == "connected" and migration == "current"
    return JSONResponse(
        {"status": "ok" if healthy else "degraded", "database": database, "migration": migration},
        status_code=200 if healthy else 503,
    )


@app.get("/api/demo")
def demo() -> dict:
    return DEMO_CONTENT


@app.exception_handler(Exception)
async def unexpected_error(_request: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled API error", exc_info=exc)
    return JSONResponse(status_code=500, content={"detail": "An unexpected error occurred."})
