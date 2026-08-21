import secrets
from pathlib import Path

from pydantic_settings import BaseSettings

_DEV_SECRET_FILE = Path(__file__).resolve().parent.parent / ".jwt_dev_secret"


def _dev_jwt_secret() -> str:
    """Stable-across-restarts secret for local dev only, cached in a gitignored
    file so backend restarts don't invalidate every logged-in session. Real
    deployments must set PRGI_JWT_SECRET explicitly -- see the warning below."""
    if _DEV_SECRET_FILE.exists():
        return _DEV_SECRET_FILE.read_text().strip()
    secret = secrets.token_hex(32)
    _DEV_SECRET_FILE.write_text(secret)
    return secret


class Settings(BaseSettings):
    database_url: str = "postgresql+psycopg://prgi:prgi@localhost:5432/prgi_titles"
    embedding_model_name: str = "sentence-transformers/LaBSE"

    candidate_shortlist_size: int = 80
    verification_probability_reject_threshold: float = 50.0

    similarity_weight_phonetic: float = 0.30
    similarity_weight_edit_distance: float = 0.30
    similarity_weight_token_overlap: float = 0.20
    similarity_weight_semantic: float = 0.20

    # Dev-only default so the app runs out of the box and survives restarts (cached in
    # backend/.jwt_dev_secret, gitignored). This is NOT safe for anything beyond local dev --
    # set PRGI_JWT_SECRET in a real .env before deploying anywhere reachable by others, otherwise
    # anyone can forge login tokens.
    jwt_secret: str = _dev_jwt_secret()
    jwt_expire_minutes: int = 60 * 24

    class Config:
        env_file = ".env"
        env_prefix = "PRGI_"


settings = Settings()
