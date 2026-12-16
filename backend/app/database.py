from motor.motor_asyncio import AsyncIOMotorClient
from .config import settings

client = AsyncIOMotorClient(settings.mongodb_url)
db = client[settings.mongodb_db]

async def ensure_indexes():
    await db.users.create_index("email", unique=True)
    await db.parking.create_index([("location", "2dsphere")])
    await db.parking.create_index([("status", 1), ("created_at", -1)])
    await db.slots.create_index([("parking_id", 1), ("vehicle_type", 1)])
    await db.bookings.create_index([("user_id", 1), ("start_at", 1)])
    await db.bookings.create_index([("owner_id", 1), ("start_at", 1)])
    await db.bookings.create_index("qr_token", unique=True)
