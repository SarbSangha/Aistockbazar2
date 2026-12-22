import logging
import secrets

from fastapi import Header, HTTPException

from .config import ADMIN_TOKEN


def warn_if_open() -> None:
    if not ADMIN_TOKEN:
        logging.getLogger("auth").warning("ADMIN_TOKEN is not set: anyone can upload, edit and delete images.")


def require_admin(x_admin_token: str | None = Header(default=None)) -> None:
    """Admin endpoints need X-Admin-Token to match ADMIN_TOKEN (when it is set)."""
    if ADMIN_TOKEN and not (x_admin_token and secrets.compare_digest(x_admin_token, ADMIN_TOKEN)):
        raise HTTPException(status_code=401, detail="Admin token required")
