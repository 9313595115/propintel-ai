"""
PropIntel AI: API entry point.

Run:  uvicorn app.main:app --reload --port 8000
Docs: http://localhost:8000/docs   (interactive, auto-generated)
"""
import logging
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .database import Base, SessionLocal, engine
from .models import ApiUsage
from .routers import admin, auth, core

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
settings = get_settings()

@asynccontextmanager
async def lifespan(_app):
    Base.metadata.create_all(engine)   # no-op if tables exist (Alembic handles schema changes in production)
    yield


app = FastAPI(lifespan=lifespan, title="PropIntel AI API", version="0.1.0-prototype",
              description="AI property intelligence for Ahmedabad. Prototype running on SYNTHETIC demonstration data.")
app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origin_list, allow_credentials=True,
                   allow_methods=["*"], allow_headers=["*"])


@app.middleware("http")
async def security_headers_and_usage(request: Request, call_next):
    """Adds basic security headers and records every API call (for the admin API-usage view)."""
    start = time.perf_counter()
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    if request.url.path.startswith("/api") and request.method != "OPTIONS":
        try:
            with SessionLocal() as db:
                db.add(ApiUsage(user_id=getattr(request.state, "user_id", None), method=request.method,
                                path=request.scope.get("route").path if request.scope.get("route") else request.url.path,
                                status_code=response.status_code,
                                duration_ms=(time.perf_counter() - start) * 1000))
                db.commit()
        except Exception:  # usage logging must never break a request
            logging.getLogger("propintel").exception("usage logging failed")
    return response


app.include_router(auth.router)
app.include_router(core.router)
app.include_router(admin.router)


@app.get("/api/health")
def health():
    return {"status": "ok", "llm_enabled": settings.llm_enabled, "version": app.version}
