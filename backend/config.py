"""
Central configuration — all secrets and tunables come from environment variables.
"""

import os
from dotenv import load_dotenv

load_dotenv()

# ── MongoDB ──────────────────────────────────────────────
MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")
DB_NAME = os.getenv("DB_NAME", "horse_management")

# ── JWT / Auth ───────────────────────────────────────────
SECRET_KEY = os.getenv("SECRET_KEY", "dev-only-change-me-in-production-64chars!")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "60"))

# ── CORS ─────────────────────────────────────────────────
CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")

# ── Rate Limiting ────────────────────────────────────────
RATE_LIMIT = os.getenv("RATE_LIMIT", "30/minute")
