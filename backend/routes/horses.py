"""
Horse CRUD routes — scoped to the authenticated owner.
"""

from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from bson import ObjectId

from auth import get_current_user
from database import get_db
from schemas import HorseCreate, HorseUpdate, HorseResponse, MonitoringResponse
from ml.smote_processor import generate_fake_vitals, predict_outcome

router = APIRouter(prefix="/api/horses", tags=["horses"])


async def _next_horse_id(db) -> str:
    """Generate next sequential horse ID like HSE-0001."""
    last = await db.horses.find_one(sort=[("horse_id", -1)])
    if last and last.get("horse_id", "").startswith("HSE-"):
        try:
            num = int(last["horse_id"].split("-")[1]) + 1
        except (IndexError, ValueError):
            num = 1
    else:
        num = 1
    return f"HSE-{num:04d}"


def _serialize_horse(doc: dict) -> dict:
    """Convert MongoDB document to response dict."""
    return {
        "id": str(doc["_id"]),
        "horse_id": doc["horse_id"],
        "name": doc["name"],
        "breed": doc.get("breed", "Other"),
        "age": doc["age"],
        "weight_kg": doc["weight_kg"],
        "color": doc.get("color", "Bay"),
        "notes": doc.get("notes", ""),
        "health_status": doc.get("health_status", "unknown"),
        "last_checked": doc.get("last_checked"),
        "owner_id": str(doc["owner_id"]),
        "created_at": doc["created_at"],
    }


# ── LIST ALL HORSES ─────────────────────────────────────

@router.get("")
async def list_horses(current_user: dict = Depends(get_current_user)):
    db = get_db()
    cursor = db.horses.find({"owner_id": current_user["_id"]}).sort("created_at", -1)
    horses = []
    async for doc in cursor:
        horses.append(_serialize_horse(doc))
    return horses


# ── ADD HORSE ────────────────────────────────────────────

@router.post("", status_code=201)
async def add_horse(
    horse: HorseCreate,
    current_user: dict = Depends(get_current_user),
):
    db = get_db()
    horse_id = await _next_horse_id(db)

    doc = {
        "horse_id": horse_id,
        "name": horse.name,
        "breed": horse.breed,
        "age": horse.age,
        "weight_kg": horse.weight_kg,
        "color": horse.color,
        "notes": horse.notes or "",
        "health_status": "unknown",
        "last_checked": None,
        "owner_id": current_user["_id"],
        "created_at": datetime.now(timezone.utc),
    }
    result = await db.horses.insert_one(doc)
    doc["_id"] = result.inserted_id
    return _serialize_horse(doc)


# ── GET SINGLE HORSE ────────────────────────────────────

@router.get("/{horse_id}")
async def get_horse(horse_id: str, current_user: dict = Depends(get_current_user)):
    db = get_db()
    doc = await db.horses.find_one({
        "horse_id": horse_id,
        "owner_id": current_user["_id"],
    })
    if not doc:
        raise HTTPException(status_code=404, detail="Horse not found")
    return _serialize_horse(doc)


# ── UPDATE HORSE ─────────────────────────────────────────

@router.put("/{horse_id}")
async def update_horse(
    horse_id: str,
    updates: HorseUpdate,
    current_user: dict = Depends(get_current_user),
):
    db = get_db()
    doc = await db.horses.find_one({
        "horse_id": horse_id,
        "owner_id": current_user["_id"],
    })
    if not doc:
        raise HTTPException(status_code=404, detail="Horse not found")

    update_data = {k: v for k, v in updates.model_dump().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=400, detail="No fields to update")

    await db.horses.update_one({"_id": doc["_id"]}, {"$set": update_data})
    updated = await db.horses.find_one({"_id": doc["_id"]})
    return _serialize_horse(updated)


# ── DELETE HORSE ─────────────────────────────────────────

@router.delete("/{horse_id}", status_code=204)
async def delete_horse(horse_id: str, current_user: dict = Depends(get_current_user)):
    db = get_db()
    result = await db.horses.delete_one({
        "horse_id": horse_id,
        "owner_id": current_user["_id"],
    })
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Horse not found")
    # Also remove monitoring logs
    await db.monitoring_logs.delete_many({"horse_id": horse_id})
    return None


# ── MONITOR HORSE (simulate vitals + predict) ───────────

@router.post("/{horse_id}/monitor")
async def monitor_horse(
    horse_id: str,
    model: str = Query(default="random_forest"),
    current_user: dict = Depends(get_current_user),
):
    db = get_db()
    doc = await db.horses.find_one({
        "horse_id": horse_id,
        "owner_id": current_user["_id"],
    })
    if not doc:
        raise HTTPException(status_code=404, detail="Horse not found")

    pulse, temp = generate_fake_vitals()
    result = predict_outcome(pulse, temp, model)

    now = datetime.now(timezone.utc)

    # Save monitoring log
    log = {
        "horse_id": horse_id,
        "owner_id": current_user["_id"],
        "pulse": pulse,
        "temperature": temp,
        "prediction": result["prediction"],
        "status": result["status"],
        "model_used": result["model_used"],
        "accuracy": result["accuracy"],
        "timestamp": now,
    }
    await db.monitoring_logs.insert_one(log)

    # Update horse health status
    await db.horses.update_one(
        {"_id": doc["_id"]},
        {"$set": {"health_status": result["status"].lower(), "last_checked": now}},
    )

    return {
        "horse_id": horse_id,
        "pulse": pulse,
        "temperature": temp,
        **result,
        "timestamp": now.isoformat(),
    }


# ── GET MONITORING HISTORY ───────────────────────────────

@router.get("/{horse_id}/history")
async def get_history(
    horse_id: str,
    limit: int = Query(default=50, le=200),
    current_user: dict = Depends(get_current_user),
):
    db = get_db()
    # Verify ownership
    doc = await db.horses.find_one({
        "horse_id": horse_id,
        "owner_id": current_user["_id"],
    })
    if not doc:
        raise HTTPException(status_code=404, detail="Horse not found")

    cursor = db.monitoring_logs.find(
        {"horse_id": horse_id}
    ).sort("timestamp", -1).limit(limit)

    logs = []
    async for log in cursor:
        logs.append({
            "id": str(log["_id"]),
            "pulse": log["pulse"],
            "temperature": log["temperature"],
            "prediction": log["prediction"],
            "status": log["status"],
            "model_used": log["model_used"],
            "accuracy": log["accuracy"],
            "timestamp": log["timestamp"].isoformat(),
        })

    logs.reverse()  # oldest first for chart display
    return logs
