"""
Pydantic schemas for request / response validation.
"""

from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, EmailStr, Field, field_validator
import re


# ════════════════════════════════════════════════════════
#  AUTH
# ════════════════════════════════════════════════════════

class SignupRequest(BaseModel):
    username: str
    email: EmailStr
    password: str
    confirm_password: str

    @field_validator("username")
    @classmethod
    def username_min_length(cls, v):
        if len(v.strip()) < 3:
            raise ValueError("Username must be at least 3 characters")
        return v.strip()

    @field_validator("password")
    @classmethod
    def password_strength(cls, v):
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        if not re.search(r"[A-Z]", v):
            raise ValueError("Password must contain at least 1 uppercase letter")
        if not re.search(r"\d", v):
            raise ValueError("Password must contain at least 1 number")
        return v

    @field_validator("confirm_password")
    @classmethod
    def passwords_match(cls, v, info):
        if "password" in info.data and v != info.data["password"]:
            raise ValueError("Passwords do not match")
        return v


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    username: str
    user_id: str


class UserResponse(BaseModel):
    id: str
    username: str
    email: str
    created_at: Optional[datetime] = None


# ════════════════════════════════════════════════════════
#  HORSES
# ════════════════════════════════════════════════════════

BREEDS = [
    "Thoroughbred", "Arabian", "Quarter Horse", "Appaloosa",
    "Morgan", "Paint Horse", "Friesian", "Clydesdale",
    "Mustang", "Andalusian", "Warmblood", "Standardbred",
    "Shetland Pony", "Percheron", "Hanoverian", "Other"
]

COLORS = [
    "Bay", "Chestnut", "Black", "Gray", "Palomino",
    "Buckskin", "Roan", "Pinto", "White", "Dun", "Other"
]


class HorseCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    breed: str = Field(default="Other")
    age: int = Field(..., ge=0, le=50)
    weight_kg: float = Field(..., ge=50, le=1500)
    color: str = Field(default="Bay")
    notes: Optional[str] = Field(default="", max_length=500)


class HorseUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    breed: Optional[str] = None
    age: Optional[int] = Field(None, ge=0, le=50)
    weight_kg: Optional[float] = Field(None, ge=50, le=1500)
    color: Optional[str] = None
    notes: Optional[str] = Field(None, max_length=500)


class HorseResponse(BaseModel):
    id: str
    horse_id: str
    name: str
    breed: str
    age: int
    weight_kg: float
    color: str
    notes: str
    health_status: str
    last_checked: Optional[datetime] = None
    owner_id: str
    created_at: datetime


# ════════════════════════════════════════════════════════
#  MONITORING
# ════════════════════════════════════════════════════════

class MonitoringResponse(BaseModel):
    horse_id: str
    pulse: int
    temperature: float
    prediction: str
    status: str
    model_used: str
    accuracy: float
    timestamp: datetime


# ════════════════════════════════════════════════════════
#  ANALYSIS / RESEARCH
# ════════════════════════════════════════════════════════

class DatasetStats(BaseModel):
    original_count: int
    smote_count: int
    original_distribution: dict
    smote_distribution: dict


class ModelComparison(BaseModel):
    model_name: str
    accuracy_original: float
    accuracy_smote: float


class FeatureImportance(BaseModel):
    feature: str
    importance: float


class GenerateDataResponse(BaseModel):
    pulse: int
    temperature: float
    prediction: str
    status: str
    model_used: str
