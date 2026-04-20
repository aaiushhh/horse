"""
Data analysis / research routes — SMOTE stats, model comparisons, feature importance.
"""

from fastapi import APIRouter, Depends, Query

from auth import get_current_user
from ml.smote_processor import (
    get_ml_state,
    generate_fake_vitals,
    predict_outcome,
)

router = APIRouter(prefix="/api/analysis", tags=["analysis"])


@router.get("/stats")
async def get_dataset_stats(current_user: dict = Depends(get_current_user)):
    """Original vs SMOTE dataset statistics."""
    state = get_ml_state()
    return {
        "original_count": state["original_count"],
        "smote_count": state["smote_count"],
        "original_distribution": state["original_distribution"],
        "smote_distribution": state["smote_distribution"],
    }


@router.get("/models")
async def get_model_comparison(current_user: dict = Depends(get_current_user)):
    """Accuracy comparison: original vs SMOTE for each model."""
    state = get_ml_state()
    comparisons = []
    for name in state["models"]:
        comparisons.append({
            "model_name": name,
            "accuracy_original": state["acc_original"][name],
            "accuracy_smote": state["acc_smote"][name],
        })
    return comparisons


@router.get("/feature-importance")
async def get_feature_importance(current_user: dict = Depends(get_current_user)):
    """Top feature importances from Random Forest."""
    state = get_ml_state()
    return state["feature_importance"]


@router.get("/correlations")
async def get_correlations(current_user: dict = Depends(get_current_user)):
    """Correlation matrix data for heatmap."""
    state = get_ml_state()
    return state["correlations"]


@router.get("/distribution")
async def get_distribution(current_user: dict = Depends(get_current_user)):
    """Outcome distribution - original and SMOTE."""
    state = get_ml_state()
    return {
        "original": state["original_distribution"],
        "smote": state["smote_distribution"],
    }


@router.post("/generate")
async def generate_random_data(
    model: str = Query(default="random_forest"),
    current_user: dict = Depends(get_current_user),
):
    """Generate random horse vitals and predict outcome."""
    pulse, temp = generate_fake_vitals()
    result = predict_outcome(pulse, temp, model)
    return {
        "pulse": pulse,
        "temperature": temp,
        **result,
    }


@router.post("/predict")
async def custom_predict(
    pulse: int = Query(..., ge=20, le=200),
    temperature: float = Query(..., ge=35.0, le=43.0),
    model: str = Query(default="random_forest"),
    current_user: dict = Depends(get_current_user),
):
    """Predict outcome from custom input values."""
    result = predict_outcome(pulse, temperature, model)
    return {
        "pulse": pulse,
        "temperature": temperature,
        **result,
    }
