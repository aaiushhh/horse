"""
MongoDB connection via Motor (async driver).
"""

from motor.motor_asyncio import AsyncIOMotorClient
from config import MONGO_URI, DB_NAME
import sys

client: AsyncIOMotorClient = None
db = None


async def connect_db():
    """Call once at application startup."""
    global client, db
    
    try:
        client = AsyncIOMotorClient(MONGO_URI, serverSelectionTimeoutMS=5000)
        db = client[DB_NAME]

        # ── Indexes ──────────────────────────────────────────
        # Will trigger a connection attempt
        await db.users.create_index("email", unique=True)
        await db.users.create_index("username", unique=True)
        await db.horses.create_index("owner_id")
        await db.horses.create_index("horse_id", unique=True)
        await db.monitoring_logs.create_index("horse_id")

        print("✅ MongoDB connected and indexes ensured")
    except Exception as e:
        print(f"❌ Failed to connect to MongoDB at {MONGO_URI}")
        print(f"Error: {e}")
        print("Please ensure MongoDB is running or update MONGO_URI in .env")
        sys.exit(1)


async def close_db():
    """Call once at application shutdown."""
    global client
    if client:
        client.close()
        print("🔌 MongoDB connection closed")


def get_db():
    """Return the database handle."""
    return db
