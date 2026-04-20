# Changes Made — EquiWatch Refactor Log

This document records every change made during the transformation of the original Horse Survival Monitor into the production-grade EquiWatch Horse Management System.

---

## High-Level Summary

| Aspect | Before (Original) | After (Refactored) |
|---|---|---|
| **App Name** | Horse Survival Monitor | EquiWatch — Horse Management System |
| **Database** | SQLite via SQLAlchemy (file: `horse_app.db`) | MongoDB via Motor (async driver) |
| **Backend Structure** | Monolithic single-file (`main.py` — ~200 lines with all routes, ML logic, startup) | Modular: `config.py`, `database.py`, `schemas.py`, `auth.py`, `routes/auth.py`, `routes/horses.py`, `routes/analysis.py`, `ml/smote_processor.py` |
| **ML Pipeline** | Basic: single model trained in `main.py` on raw 299 records | Advanced: 3 models (RF, LR, SVM), SMOTE augmentation (299 → ~1059 records), feature importance analysis |
| **Horse Management** | None — only generic predictions | Full CRUD: add, edit, delete horses with unique IDs (HSE-0001), owner-scoped |
| **Authentication** | Basic JWT + SQLAlchemy user table | JWT + MongoDB + rate-limited login + security headers |
| **Frontend UI** | Light-themed, basic cards, Canvas-based charts | Dark glassmorphism, Recharts visualizations, animated backgrounds, responsive |
| **Frontend Pages** | Login, Signup, Dashboard (single page) | Login, Signup, Dashboard, HorseDetail, Research |
| **Deployment** | Manual `uvicorn` start, no containerization | Dockerfile (backend + frontend), docker-compose with MongoDB |
| **Dependencies** | 8 packages | 15 packages (added motor, imbalanced-learn, slowapi, python-dotenv, bcrypt pinning) |

---

## Backend Changes

### `backend/database.py` — Database Layer

**BEFORE:** SQLAlchemy + SQLite
```python
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

SQLALCHEMY_DATABASE_URL = "sqlite:///./horse_app.db"
engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()
```

**AFTER:** Motor (async MongoDB driver)
```python
from motor.motor_asyncio import AsyncIOMotorClient
from config import MONGO_URI, DB_NAME

async def connect_db():
    client = AsyncIOMotorClient(MONGO_URI, serverSelectionTimeoutMS=5000)
    db = client[DB_NAME]
    # Auto-creates indexes on users, horses, monitoring_logs
    await db.users.create_index("email", unique=True)
    await db.horses.create_index("horse_id", unique=True)
    ...
```

**Why:** SQLite is a file-based database that cannot support concurrent access, horizontal scaling, or multi-container deployments. MongoDB provides schema-flexible documents, async native drivers, and is the industry standard for cloud-deployed applications.

---

### `backend/models.py` — ORM Models

**BEFORE:** SQLAlchemy ORM model defining a `User` table:
```python
from sqlalchemy import Column, Integer, String
from database import Base

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, nullable=False)
    hashed_password = Column(String, nullable=False)
    email = Column(String, unique=True, nullable=False)
```

**AFTER:** File still exists for reference but is no longer used. Replaced by:
- `schemas.py` — Pydantic validation models for request/response serialization
- MongoDB collections are schema-free → no ORM needed

**Why:** MongoDB is document-based. Pydantic schemas handle validation at the API boundary, which is cleaner than mixing ORM models with route logic.

---

### `backend/auth.py` — Authentication Module

**BEFORE:** Synchronous SQLAlchemy queries for user lookup:
```python
from sqlalchemy.orm import Session
from models import User

def authenticate_user(db: Session, email: str, password: str):
    user = db.query(User).filter(User.email == email).first()
    ...
```

**AFTER:** Async MongoDB queries:
```python
from database import get_db

async def authenticate_user(email: str, password: str):
    db = get_db()
    user = await db.users.find_one({"email": email})
    ...
```

**Why:** Async I/O is non-blocking — the server can handle other requests while waiting for the database, dramatically improving throughput under load.

---

### `backend/main.py` — Application Entry Point

**BEFORE (monolithic, ~200 lines):** Everything in one file:
- ML model training (inline)
- All API route handlers (`/predict`, `/generate`, `/signup`, `/login`, `/me`)
- CORS setup
- No middleware, no rate limiting

**AFTER (modular, ~80 lines):**
- Lifespan handler calls `connect_db()`, `init_ml()`, `close_db()`
- Routes split into 3 routers: `auth`, `horses`, `analysis`
- SlowAPI rate limiting on login endpoint
- Security headers middleware (X-Content-Type-Options, X-Frame-Options, X-XSS-Protection)
- Configurable CORS origins from environment variable

---

### `backend/ml/smote_processor.py` — NEW FILE

**BEFORE:** ML training was 30 lines embedded inside `main.py`. Single Random Forest model trained on raw 299 records with no data balancing.

**AFTER:** Dedicated 200-line module handling:
1. Data cleaning with `pd.api.types.is_numeric_dtype()` for robust type detection
2. LabelEncoder pipeline for all categorical columns
3. SMOTE oversampling: 299 records → ~1059 balanced records
4. Training 3 models (Random Forest, Logistic Regression, SVM) on both original and SMOTE data
5. Feature importance computation
6. Correlation matrix generation
7. Random vital generation for monitoring simulation
8. Prediction function with model selection

---

### `backend/schemas.py` — NEW FILE

Pydantic models for strict API request/response validation:
- `UserCreate`, `UserLogin`, `UserOut` — authentication
- `HorseCreate`, `HorseUpdate`, `HorseOut` — horse CRUD
- `MonitoringResult` — health check responses
- `SmoteStats`, `ModelComparison`, `FeatureImportance` — analysis data

---

### `backend/config.py` — NEW FILE

Centralized configuration pulling from environment variables:
- `MONGO_URI`, `DB_NAME` — database connection
- `SECRET_KEY`, `ALGORITHM`, `ACCESS_TOKEN_EXPIRE_MINUTES` — JWT settings
- `CORS_ORIGINS` — allowed frontend origins

**Why:** No hardcoded secrets in source code. Environment-based config enables safe Git commits and per-environment deployments.

---

### `backend/routes/` — NEW DIRECTORY

Modular route organization:

| File | Endpoints | Purpose |
|---|---|---|
| `routes/auth.py` | `POST /signup`, `POST /login`, `GET /me` | User registration, login, profile |
| `routes/horses.py` | `GET/POST /horses`, `GET/PUT/DELETE /horses/{id}`, `POST /horses/{id}/monitor`, `GET /horses/{id}/history` | Horse CRUD + health monitoring |
| `routes/analysis.py` | `GET /stats`, `GET /models`, `GET /feature-importance`, `GET /distribution`, `POST /generate`, `POST /predict` | Research data & ML tools |

---

### `backend/requirements.txt` — Dependencies

**BEFORE (8 packages):**
```
fastapi, uvicorn, pandas, scikit-learn, python-jose, passlib[bcrypt], sqlalchemy, email-validator, python-multipart
```

**AFTER (15 packages):**
```
fastapi, uvicorn, pandas, scikit-learn, imbalanced-learn, motor, pymongo, python-jose, passlib[bcrypt], bcrypt==4.0.1, email-validator, python-multipart, slowapi, python-dotenv
```

| New Package | Purpose |
|---|---|
| `motor` | Async MongoDB driver |
| `pymongo` | MongoDB utilities |
| `imbalanced-learn` | SMOTE oversampling |
| `slowapi` | Rate limiting middleware |
| `python-dotenv` | .env file loading |
| `bcrypt==4.0.1` | Pinned to avoid passlib compatibility bug with bcrypt ≥4.1 |

---

### New Config Files

| File | Purpose |
|---|---|
| `backend/.env` | Local environment variables (SECRET_KEY, MONGO_URI, etc.) |
| `backend/.env.example` | Template for new developers |
| `backend/Dockerfile` | Production container image |
| `backend/.dockerignore` | Excludes dev artifacts from Docker builds |

---

## Frontend Changes

### `frontend/src/index.css` — Design System

**BEFORE:** Basic light-themed CSS with minimal styling (~100 lines).

**AFTER:** Complete dark glassmorphism design system (~500 lines):
- CSS custom properties for all colors, shadows, radii, transitions
- Animated background orbs with floating keyframe animations
- Glass cards with `backdrop-filter: blur(20px)`
- Form inputs, buttons (primary, secondary, accent, danger variants)
- Status badges (stable/critical/danger)
- Modal overlay system
- Data tables with sticky headers
- Responsive breakpoints (768px, 480px)
- Custom scrollbar styling

---

### `frontend/src/App.jsx` — Routing

**BEFORE:** 3 routes — Login, Signup, Dashboard

**AFTER:** 5 routes — Login, Signup, Dashboard, HorseDetail (`/horses/:horseId`), Research

---

### `frontend/src/api.js` — API Client

**BEFORE:** No centralized API client. Each page used inline `fetch()` calls.

**AFTER:** Centralized module with:
- `api.get()`, `api.post()`, `api.put()`, `api.del()` helper methods
- Automatic JWT token injection via `Authorization: Bearer` header
- `loginUser()`, `signupUser()`, `logout()`, `isAuthenticated()` auth helpers
- Automatic JSON parsing and error handling

---

### `frontend/src/components/Navbar.jsx` + `Navbar.css`

**BEFORE:** Simple navbar with basic links and a logout button.

**AFTER:** Glassmorphism navbar with:
- Gradient brand text ("EquiWatch")
- `NavLink` active indicators with animated underline
- User avatar chip (initials from username)
- Styled logout button with hover-to-red effect

---

### `frontend/src/pages/Login.jsx`

**BEFORE:** Basic form on a white background with minimal styling.

**AFTER:** Dark glassmorphism card centered on screen with:
- 3 animated floating background orbs
- Horse emoji branding with drop-shadow glow
- Styled form inputs with focus glow effects
- Error banner with slide-down animation

---

### `frontend/src/pages/Signup.jsx`

**BEFORE:** Basic signup form with simple HTML5 validation.

**AFTER:** Enhanced with:
- Real-time password strength validation (length, uppercase, digit)
- Confirm password match indicator
- Username length validation
- Animated success/error banners
- Redirect countdown on successful signup

---

### `frontend/src/pages/Dashboard.jsx` + `Dashboard.css`

**BEFORE:** Single-purpose monitoring page:
- Start/Stop polling for random predictions
- Canvas-based line chart for pulse/temp
- Basic stat display

**AFTER:** Full horse management hub:
- Stats row (total, stable, critical, at-risk counts)
- Horse card grid with status badges, breed/age/weight metadata
- "Add Horse" modal with breed/color selectors
- Quick-monitor button per horse (with spin animation)
- Delete horse with confirmation
- Navigate to individual horse detail page
- Empty state illustration for new users

---

### `frontend/src/pages/HorseDetail.jsx` + `HorseDetail.css` — NEW

Individual horse monitoring page:
- Back navigation to dashboard
- Horse metadata display (ID, breed, age, weight, color, notes)
- ML model selector (Random Forest, Logistic Regression, SVM)
- Start/Stop live monitoring with 2.5s polling interval
- Live readings dashboard (pulse, temp, prediction, status, accuracy)
- Recharts `AreaChart` for pulse and temperature trends
- Full monitoring history table
- Edit horse modal
- Delete with confirmation

---

### `frontend/src/pages/Research.jsx` + `Research.css` — NEW

Data science and analysis page:
- Dataset stats cards (original 299 → SMOTE ~1059)
- Side-by-side pie charts comparing class distribution pre/post SMOTE
- Bar chart comparing model accuracies (Original vs SMOTE)
- Horizontal bar chart for feature importance rankings
- Random data generator tool with model selection
- Custom prediction tool (enter pulse + temperature → get prediction)

---

## Infrastructure Changes

### `docker-compose.yml` — NEW

Orchestrates three services:
```yaml
services:
  mongodb:    # mongo:7 with persistent volume
  backend:    # Python 3.11, mounts ./backend for live reload
  frontend:   # Node 18 build → Nginx serve
```

### `frontend/Dockerfile` — NEW

Multi-stage build:
1. **Build stage:** `node:18-alpine` → `npm install` → `npm run build`
2. **Serve stage:** `nginx:alpine` → copies built assets → serves on port 80

### `backend/Dockerfile` — NEW

Single-stage: `python:3.11-slim` → installs system deps → pip install → runs uvicorn

---

## Files Added (New)

| File | Purpose |
|---|---|
| `backend/config.py` | Centralized environment config |
| `backend/schemas.py` | Pydantic request/response models |
| `backend/database.py` | Rewritten for MongoDB |
| `backend/ml/__init__.py` | ML package init |
| `backend/ml/smote_processor.py` | SMOTE + multi-model training |
| `backend/routes/__init__.py` | Routes package init |
| `backend/routes/auth.py` | Auth endpoints |
| `backend/routes/horses.py` | Horse CRUD + monitoring |
| `backend/routes/analysis.py` | Research/analysis endpoints |
| `backend/.env` / `.env.example` | Environment configuration |
| `backend/Dockerfile` | Backend container |
| `backend/.dockerignore` | Docker build exclusions |
| `frontend/Dockerfile` | Frontend container |
| `frontend/src/api.js` | Centralized API client |
| `frontend/src/pages/HorseDetail.jsx` | Horse detail page |
| `frontend/src/pages/HorseDetail.css` | Horse detail styles |
| `frontend/src/pages/Research.jsx` | Research page |
| `frontend/src/pages/Research.css` | Research styles |
| `frontend/src/pages/Dashboard.css` | Dashboard styles |
| `frontend/src/components/Navbar.css` | Navbar styles |
| `docker-compose.yml` | Multi-container orchestration |
| `about.md` | Architecture documentation |

## Files Modified

| File | What Changed |
|---|---|
| `backend/main.py` | Monolith → modular lifespan + router imports |
| `backend/auth.py` | SQLAlchemy sync → Motor async |
| `backend/requirements.txt` | 8 → 15 dependencies |
| `frontend/src/index.css` | Light theme → dark glassmorphism design system |
| `frontend/src/App.jsx` | 3 routes → 5 routes |
| `frontend/src/App.css` | Cleared (design system moved to index.css) |
| `frontend/src/components/Navbar.jsx` | Basic → glassmorphism with NavLink active states |
| `frontend/src/pages/Login.jsx` | Basic form → animated dark card |
| `frontend/src/pages/Signup.jsx` | Basic form → password validation + animations |
| `frontend/src/pages/Dashboard.jsx` | Monitor-only → full horse management CRUD |
| `frontend/index.html` | Generic title → SEO metadata |
