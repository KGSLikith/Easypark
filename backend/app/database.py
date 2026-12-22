
from motor.motor_asyncio import AsyncIOMotorClient
from .config import settings

client = AsyncIOMotorClient(settings.mongodb_url)
db = client[settings.mongodb_db]


async def ensure_indexes():

    # --------------------------------
    # USERS
    # --------------------------------

    await db.users.create_index(
        "email",
        unique=True
    )

    # --------------------------------
    # PASSWORD RESET OTPs
    # --------------------------------

    await db.password_resets.create_index("email")

    # Automatically remove expired OTP records
    await db.password_resets.create_index(
        "expires_at",
        expireAfterSeconds=0
    )

    # Automatically remove expired reset-token records
    await db.password_resets.create_index(
        "reset_expires_at",
        expireAfterSeconds=0
    )

    # --------------------------------
    # PARKING
    # --------------------------------

    await db.parking.create_index(
        [("location", "2dsphere")]
    )

    await db.parking.create_index(
        [("status", 1), ("created_at", -1)]
    )

    # --------------------------------
    # SLOTS
    # --------------------------------

    await db.slots.create_index(
        [("parking_id", 1), ("vehicle_type", 1)]
    )

    # --------------------------------
    # BOOKINGS
    # --------------------------------

    await db.bookings.create_index(
        [("user_id", 1), ("start_at", 1)]
    )

    await db.bookings.create_index(
        [("owner_id", 1), ("start_at", 1)]
    )

    await db.bookings.create_index(
        "qr_token",
        unique=True
    )
