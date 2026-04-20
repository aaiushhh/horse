"""
SMOTE data augmentation + ML model training.

Loads horse.csv, applies SMOTE to upsample to ~1000 records,
trains three classifiers on both original and augmented data.
"""

import pandas as pd
import numpy as np
import random
from pathlib import Path

from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.svm import SVC
from sklearn.metrics import accuracy_score
from imblearn.over_sampling import SMOTE

# ── Module-level state (populated by init_ml) ────────────
_state = {}


def init_ml():
    """Train all models on startup. Call once."""
    csv_path = Path(__file__).resolve().parent.parent / "horse.csv"
    df = pd.read_csv(csv_path)

    target = "outcome"
    X = df.drop(target, axis=1)
    y = df[target]

    # ── Outcome counts (original) ────────────────────────
    counts = y.value_counts().to_dict()

    # ── Fill missing values ──────────────────────────────
    for col in X.columns:
        if pd.api.types.is_numeric_dtype(X[col]):
            X[col] = X[col].fillna(X[col].median())
        else:
            X[col] = X[col].fillna("Unknown")

    # ── Encode categoricals ──────────────────────────────
    encoders = {}
    for col in X.columns:
        if not pd.api.types.is_numeric_dtype(X[col]):
            le = LabelEncoder()
            X[col] = le.fit_transform(X[col].astype(str))
            encoders[col] = le

    target_encoder = LabelEncoder()
    y_encoded = target_encoder.fit_transform(y)

    # ── Split ORIGINAL data ──────────────────────────────
    X_train_orig, X_test, y_train_orig, y_test = train_test_split(
        X, y_encoded, test_size=0.2, random_state=42, stratify=y_encoded
    )

    # ── Train on ORIGINAL data ───────────────────────────
    models_orig = {
        "random_forest": RandomForestClassifier(n_estimators=300, random_state=42),
        "logistic_regression": LogisticRegression(max_iter=1000, random_state=42),
        "svm": SVC(random_state=42),
    }
    acc_original = {}
    for name, m in models_orig.items():
        m.fit(X_train_orig, y_train_orig)
        acc_original[name] = round(accuracy_score(y_test, m.predict(X_test)) * 100, 2)

    # ── Apply SMOTE ──────────────────────────────────────
    # Target roughly 1000 total records (balanced classes)
    n_classes = len(target_encoder.classes_)
    target_per_class = 1000 // n_classes  # ~333 each

    sampling_strategy = {}
    for cls_idx in range(n_classes):
        current = int((y_train_orig == cls_idx).sum())
        if target_per_class > current:
            sampling_strategy[cls_idx] = target_per_class

    smote = SMOTE(
        sampling_strategy=sampling_strategy,
        random_state=42,
        k_neighbors=min(5, min((y_train_orig == c).sum() for c in range(n_classes)) - 1),
    )
    X_train_smote, y_train_smote = smote.fit_resample(X_train_orig, y_train_orig)

    smote_counts_raw = pd.Series(y_train_smote).value_counts().to_dict()
    smote_distribution = {}
    for idx, cls_name in enumerate(target_encoder.classes_):
        smote_distribution[cls_name] = int(smote_counts_raw.get(idx, 0))
    total_smote = int(len(y_train_smote) + len(y_test))

    # ── Train on SMOTE data ──────────────────────────────
    models_smote = {
        "random_forest": RandomForestClassifier(n_estimators=300, random_state=42),
        "logistic_regression": LogisticRegression(max_iter=1000, random_state=42),
        "svm": SVC(random_state=42),
    }
    acc_smote = {}
    for name, m in models_smote.items():
        m.fit(X_train_smote, y_train_smote)
        acc_smote[name] = round(accuracy_score(y_test, m.predict(X_test)) * 100, 2)

    # ── Feature importance (from SMOTE RF) ───────────────
    rf_smote = models_smote["random_forest"]
    importances = rf_smote.feature_importances_
    feature_names = list(X.columns)
    feature_importance = sorted(
        [{"feature": f, "importance": round(float(imp), 4)}
         for f, imp in zip(feature_names, importances)],
        key=lambda x: x["importance"],
        reverse=True,
    )

    # ── Default feature values (for prediction) ─────────
    default_values = {}
    for col in X.columns:
        if col in encoders:
            default_values[col] = int(encoders[col].transform([encoders[col].classes_[0]])[0])
        else:
            default_values[col] = float(X[col].median())

    # ── Correlation matrix ───────────────────────────────
    X_with_target = X.copy()
    X_with_target["outcome"] = y_encoded
    corr_matrix = X_with_target.corr()
    correlations = {
        "columns": list(corr_matrix.columns),
        "data": corr_matrix.round(3).values.tolist(),
    }

    # ── Store everything ─────────────────────────────────
    _state.update({
        "models": models_smote,           # Use SMOTE-trained models for inference
        "target_encoder": target_encoder,
        "encoders": encoders,
        "default_values": default_values,
        "feature_names": feature_names,
        "acc_original": acc_original,
        "acc_smote": acc_smote,
        "feature_importance": feature_importance,
        "correlations": correlations,
        "original_count": len(df),
        "smote_count": total_smote,
        "original_distribution": counts,
        "smote_distribution": smote_distribution,
    })

    print("✅ ML Models ready (Original + SMOTE)")
    for name in models_smote:
        print(f"   {name}: original={acc_original[name]}%  smote={acc_smote[name]}%")
    print(f"   Dataset: {len(df)} → ~{total_smote} (with SMOTE)")


def get_ml_state():
    """Return the trained ML state dict."""
    return _state


def generate_fake_vitals():
    """Generate random horse vitals for monitoring simulation."""
    pulse = random.randint(60, 100)
    temp = round(random.uniform(37.5, 39.5), 1)
    # 20% chance of abnormal readings
    if random.random() < 0.2:
        pulse = random.randint(110, 150)
        temp = round(random.uniform(39.5, 41.5), 1)
    return pulse, temp


def predict_outcome(pulse: int, temp: float, model_name: str = "random_forest"):
    """Run prediction with given vitals using specified model."""
    state = get_ml_state()
    if model_name not in state["models"]:
        model_name = "random_forest"

    model = state["models"][model_name]
    new_data = state["default_values"].copy()
    new_data["pulse"] = pulse
    new_data["rectal_temp"] = temp

    new_df = pd.DataFrame([new_data])
    pred = model.predict(new_df)
    result = state["target_encoder"].inverse_transform(pred)[0]

    if result == "lived":
        status = "STABLE"
    elif result == "euthanized":
        status = "CRITICAL"
    else:
        status = "DANGER"

    return {
        "prediction": result,
        "status": status,
        "model_used": model_name,
        "accuracy": state["acc_smote"][model_name],
    }
