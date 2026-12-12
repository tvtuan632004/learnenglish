from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[1]


class Settings(BaseSettings):
    database_path: Path = Path("runtime/english_workspace.sqlite3")
    media_path: Path = Path("runtime/media")
    backup_path: Path = Path("runtime/backups")
    cors_origin: str = "http://127.0.0.1:5173"
    # Vocabulary review schedule (days after each spaced correct answer) and the stage that counts as
    # Mastered. Defaults pending Product Owner approval; override with EW_VOCAB_REVIEW_INTERVALS / EW_VOCAB_MASTERY_STAGE.
    vocab_review_intervals: str = "1,3,7,14,30,60"
    vocab_mastery_stage: int = 4

    model_config = SettingsConfigDict(
        env_prefix="EW_", env_file=BACKEND_DIR / ".env", extra="ignore"
    )

    def resolved_database_path(self) -> Path:
        return self._resolve(self.database_path)

    def resolved_media_path(self) -> Path:
        return self._resolve(self.media_path)

    def resolved_backup_path(self) -> Path:
        return self._resolve(self.backup_path)

    @staticmethod
    def _resolve(path: Path) -> Path:
        return path if path.is_absolute() else BACKEND_DIR / path


@lru_cache
def get_settings() -> Settings:
    return Settings()
