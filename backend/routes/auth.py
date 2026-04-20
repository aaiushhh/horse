"""
Authentication routes — signup, login, current user profile.
"""

from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from bson import ObjectId

from auth import hash_password, verify_password, create_access_token, get_current_user
from database import get_db
from schemas import SignupRequest, LoginRequest, Token, UserResponse

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/signup", status_code=201)
async def signup(req: SignupRequest):
    db = get_db()

    # Check existing email
    if await db.users.find_one({"email": req.email}):
        raise HTTPException(status_code=400, detail="Email already registered")

    # Check existing username
    if await db.users.find_one({"username": req.username}):
        raise HTTPException(status_code=400, detail="Username already taken")

    user_doc = {
        "username": req.username,
        "email": req.email,
        "hashed_password": hash_password(req.password),
        "created_at": datetime.now(timezone.utc),
    }
    result = await db.users.insert_one(user_doc)
    return {"message": "Account created successfully", "user_id": str(result.inserted_id)}


@router.post("/login", response_model=Token)
async def login(req: LoginRequest):
    db = get_db()
    user = await db.users.find_one({"email": req.email})

    if not user or not verify_password(req.password, user["hashed_password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    token = create_access_token(data={"sub": str(user["_id"])})
    return Token(
        access_token=token,
        token_type="bearer",
        username=user["username"],
        user_id=str(user["_id"]),
    )


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    return UserResponse(
        id=current_user["_id"],
        username=current_user["username"],
        email=current_user["email"],
        created_at=current_user.get("created_at"),
    )
