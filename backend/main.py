"""
Horse Management System — FastAPI entry point.
"""

from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded

from config import CORS_ORIGINS, RATE_LIMIT
from database import connect_db, close_db
from ml.smote_processor import init_ml

from routes.auth import router as auth_router
from routes.horses import router as horses_router
from routes.analysis import router as analysis_router


# ── Rate limiter ─────────────────────────────────────────
limiter = Limiter(key_func=get_remote_address, default_limits=[RATE_LIMIT])


# ── Lifespan (startup / shutdown) ────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    print("🚀 Starting Horse Management System…")
    init_ml()           # Train models with SMOTE
    await connect_db()  # Connect to MongoDB
    yield
    # Shutdown
    await close_db()


# ── App ──────────────────────────────────────────────────
app = FastAPI(
    title="Horse Management System API",
    version="2.0.0",
    description="Horse health monitoring & management with ML predictions",
    lifespan=lifespan,
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)


# ── CORS ─────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Security headers middleware ──────────────────────────
@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response: Response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    return response


# ── Include routers ──────────────────────────────────────
app.include_router(auth_router)
app.include_router(horses_router)
app.include_router(analysis_router)


# ── Health check ─────────────────────────────────────────
@app.get("/api/health")
async def health_check():
    return {"status": "ok", "service": "Horse Management System"}
