from fastapi import FastAPI, Query, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

import pandas as pd
import random

from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.svm import SVC
from sklearn.metrics import accuracy_score

from database import engine, get_db
import models
from auth import (
    SignupRequest, LoginRequest, Token,
    hash_password, verify_password,
    create_access_token, verify_token
)

# =============================
# CREATE DB TABLES
# =============================

models.Base.metadata.create_all(bind=engine)

# =============================
# LOAD DATASET
# =============================

df = pd.read_csv("horse.csv")

target = "outcome"
X = df.drop(target, axis=1)
y = df[target]

# =============================
# SURVIVAL STATISTICS
# =============================

counts = df["outcome"].value_counts()
total = len(df)
lived_count = counts.get("lived", 0)
died_count = counts.get("died", 0)
euthanized_count = counts.get("euthanized", 0)

# =============================
# HANDLE MISSING VALUES
# =============================

for col in X.columns:
    if X[col].dtype == "object":
        X[col] = X[col].fillna("Unknown")
    else:
        X[col] = X[col].fillna(X[col].median())

# =============================
# ENCODE CATEGORICAL
# =============================

encoders = {}
for col in X.columns:
    if X[col].dtype == "object":
        le = LabelEncoder()
        X[col] = le.fit_transform(X[col].astype(str))
        encoders[col] = le

target_encoder = LabelEncoder()
y = target_encoder.fit_transform(y)

# =============================
# TRAIN MODELS
# =============================

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42
)

rf_model = RandomForestClassifier(n_estimators=300, random_state=42)
lr_model = LogisticRegression(max_iter=1000, random_state=42)
svm_model = SVC(random_state=42)

rf_model.fit(X_train, y_train)
lr_model.fit(X_train, y_train)
svm_model.fit(X_train, y_train)

ml_models = {
    "random_forest": rf_model,
    "logistic_regression": lr_model,
    "svm": svm_model,
}

accuracies = {}
for name, m in ml_models.items():
    preds = m.predict(X_test)
    accuracies[name] = round(accuracy_score(y_test, preds) * 100, 2)

print("✅ All Models Ready")
for name, acc in accuracies.items():
    print(f"   {name}: {acc}%")

# =============================
# DEFAULT VALUES
# =============================

default_values = {}
for col in X.columns:
    if col in encoders:
        default_values[col] = encoders[col].transform(
            [encoders[col].classes_[0]]
        )[0]
    else:
        default_values[col] = X[col].median()

# =============================
# FAKE DATA GENERATOR
# =============================

def generate_fake_data():
    pulse = random.randint(60, 100)
    temp = round(random.uniform(37.5, 39.5), 1)
    if random.random() < 0.2:
        pulse = random.randint(110, 150)
        temp = round(random.uniform(39.5, 41.5), 1)
    return pulse, temp

# =============================
# FASTAPI APP
# =============================

app = FastAPI(title="Horse Survival Monitor API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# =============================
# AUTH ENDPOINTS
# =============================

@app.post("/signup", status_code=201)
def signup(req: SignupRequest, db: Session = Depends(get_db)):
    # Check existing email
    if db.query(models.User).filter(models.User.email == req.email).first():
        raise HTTPException(status_code=400, detail="Email already registered")
    # Check existing username
    if db.query(models.User).filter(models.User.username == req.username).first():
        raise HTTPException(status_code=400, detail="Username already taken")

    user = models.User(
        username=req.username,
        email=req.email,
        hashed_password=hash_password(req.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return {"message": "Account created successfully"}


@app.post("/login", response_model=Token)
def login(req: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == req.email).first()
    if not user or not verify_password(req.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )
    token = create_access_token(data={"sub": str(user.id)})
    return Token(access_token=token, token_type="bearer", username=user.username)

# =============================
# PROTECTED ENDPOINTS
# =============================

@app.get("/stats")
def get_stats(current_user: models.User = Depends(verify_token)):
    return {
        "total": int(total),
        "lived": int(lived_count),
        "died": int(died_count),
        "euthanized": int(euthanized_count),
    }


@app.get("/monitor")
def get_monitor(
    model: str = Query(default="random_forest"),
    current_user: models.User = Depends(verify_token),
):
    if model not in ml_models:
        model = "random_forest"

    selected_model = ml_models[model]
    pulse, temp = generate_fake_data()

    new_data = default_values.copy()
    new_data["pulse"] = pulse
    new_data["rectal_temp"] = temp

    new_df = pd.DataFrame([new_data])
    pred = selected_model.predict(new_df)
    result = target_encoder.inverse_transform(pred)[0]

    if result == "lived":
        horse_status = "STABLE"
    elif result == "euthanized":
        horse_status = "CRITICAL"
    else:
        horse_status = "DANGER"

    return {
        "pulse": pulse,
        "temperature": temp,
        "prediction": result,
        "status": horse_status,
        "model_used": model,
        "accuracy": accuracies[model],
    }
