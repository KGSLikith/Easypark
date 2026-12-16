
from fastapi import FastAPI, Depends, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from datetime import datetime, timezone
from bson import ObjectId
from pymongo import ReturnDocument
from jose import jwt
import qrcode
import io
import secrets

from .config import settings
from .database import db, client, ensure_indexes
from .schemas import (
    RegisterIn,
    LoginIn,
    ParkingIn,
    SlotIn,
    BookingIn,
    DecisionIn
)
from .security import (
    hash_password,
    verify_password,
    create_token,
    current_user,
    require_role
)


app = FastAPI(title="EasyPark API", version="1.2.0")


# --------------------------------------------------
# CORS CONFIGURATION
# --------------------------------------------------

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


# --------------------------------------------------
# COMMON HELPER FUNCTIONS
# --------------------------------------------------

def serialize_value(value):
    """Convert MongoDB values into JSON-safe values."""

    if isinstance(value, ObjectId):
        return str(value)

    if isinstance(value, datetime):
        return value.isoformat()

    if isinstance(value, list):
        return [serialize_value(item) for item in value]

    if isinstance(value, dict):
        return {
            key: serialize_value(item)
            for key, item in value.items()
        }

    return value


def serialize(doc):
    if not doc:
        return None

    result = dict(doc)

    if "_id" in result:
        result["id"] = str(result.pop("_id"))

    location = result.get("location")

    if isinstance(location, dict):
        coordinates = location.get("coordinates")

        if coordinates:
            result["coordinates"] = coordinates

    return serialize_value(result)


def oid(value):
    if not ObjectId.is_valid(value):
        raise HTTPException(400, "Invalid ID")

    return ObjectId(value)


# --------------------------------------------------
# STARTUP AND SHUTDOWN
# --------------------------------------------------

@app.on_event("startup")
async def startup():

    await ensure_indexes()

    if not await db.users.find_one({
        "email": settings.admin_email.lower()
    }):
        await db.users.insert_one({
            "name": "Administrator",
            "email": settings.admin_email.lower(),
            "password_hash": hash_password(
                settings.admin_password
            ),
            "role": "admin",
            "created_at": datetime.now(timezone.utc)
        })


@app.on_event("shutdown")
async def shutdown():
    client.close()


# --------------------------------------------------
# HOME AND HEALTH CHECK
# --------------------------------------------------

@app.get("/")
async def root():
    return {
        "name": "EasyPark API",
        "docs": "/docs"
    }


@app.get("/api/health")
async def health():
    await db.command("ping")

    return {
        "status": "ok",
        "database": "mongodb"
    }


# --------------------------------------------------
# AUTHENTICATION
# --------------------------------------------------

@app.post("/api/auth/register")
async def register(data: RegisterIn):

    email = data.email.lower()

    if await db.users.find_one({"email": email}):
        raise HTTPException(
            409,
            "Email already registered"
        )

    user = {
        "name": data.name,
        "email": email,
        "password_hash": hash_password(data.password),
        "role": data.role,
        "created_at": datetime.now(timezone.utc)
    }

    result = await db.users.insert_one(user)

    return {
        "access_token": create_token(
            str(result.inserted_id),
            data.role
        ),
        "token_type": "bearer",
        "user": {
            "id": str(result.inserted_id),
            "name": data.name,
            "email": email,
            "role": data.role
        }
    }


@app.post("/api/auth/login")
async def login(data: LoginIn):

    user = await db.users.find_one({
        "email": data.email.lower()
    })

    if not user or not verify_password(
        data.password,
        user["password_hash"]
    ):
        raise HTTPException(
            401,
            "Incorrect email or password"
        )

    return {
        "access_token": create_token(
            str(user["_id"]),
            user["role"]
        ),
        "token_type": "bearer",
        "user": {
            "id": str(user["_id"]),
            "name": user["name"],
            "email": user["email"],
            "role": user["role"]
        }
    }


@app.get("/api/auth/me")
async def me(user=Depends(current_user)):

    return {
        "id": str(user["_id"]),
        "name": user["name"],
        "email": user["email"],
        "role": user["role"]
    }


# --------------------------------------------------
# PARKING FACILITY CREATION
# --------------------------------------------------

@app.post("/api/parking")
async def create_parking(
    data: ParkingIn,
    user=Depends(require_role("owner"))
):

    doc = data.model_dump()

    doc.update({
        "owner_id": user["_id"],
        "status": "pending",
        "location": {
            "type": "Point",
            "coordinates": [
                data.longitude,
                data.latitude
            ]
        },
        "created_at": datetime.now(timezone.utc)
    })

    result = await db.parking.insert_one(doc)

    return {
        "id": str(result.inserted_id),
        "status": "pending",
        "message": "Facility submitted for admin verification"
    }


@app.get("/api/parking/mine")
async def my_parking(user=Depends(require_role("owner"))):

    docs = await db.parking.find(
        {"owner_id": user["_id"]}
    ).sort("created_at", -1).to_list(200)

    return [serialize(d) for d in docs]


# --------------------------------------------------
# PARKING SLOT CREATION - NEW CORRECTED ENDPOINT
# --------------------------------------------------

@app.post("/api/parking/{parking_id}/slots")
async def create_slots(
    parking_id: str,
    data: SlotIn,
    user=Depends(require_role("owner"))
):

    parking_oid = oid(parking_id)

    # Verify that the parking facility belongs to this owner.
    parking = await db.parking.find_one({
        "_id": parking_oid,
        "owner_id": user["_id"]
    })

    if not parking:
        raise HTTPException(
            404,
            "Parking facility not found or you are not its owner."
        )

    # Verify vehicle support.
    if (
        data.vehicle_type == "car"
        and not parking.get("supports_car", False)
    ):
        raise HTTPException(
            400,
            "This facility does not support cars."
        )

    if (
        data.vehicle_type == "two_wheeler"
        and not parking.get("supports_bike", False)
    ):
        raise HTTPException(
            400,
            "This facility does not support two-wheelers."
        )

    now = datetime.now(timezone.utc)

    slot_documents = [
        {
            "parking_id": parking_oid,
            "owner_id": user["_id"],
            "vehicle_type": data.vehicle_type,
            "label": f"{data.label_prefix} {i + 1}",
            "active": True,
            "created_at": now
        }
        for i in range(data.count)
    ]

    result = await db.slots.insert_many(slot_documents)

    return {
        "message": (
            f"{len(result.inserted_ids)} slots created successfully."
        ),
        "count": len(result.inserted_ids),
        "slots": [
            {
                "id": str(slot_id),
                "label": f"{data.label_prefix} {i + 1}",
                "vehicle_type": data.vehicle_type
            }
            for i, slot_id in enumerate(result.inserted_ids)
        ]
    }


# --------------------------------------------------
# GET PARKING SLOTS
# --------------------------------------------------

@app.get("/api/parking/{parking_id}/slots")
async def parking_slots(
    parking_id: str,
    vehicle_type: str = Query(
        default="car",
        pattern="^(car|two_wheeler)$"
    )
):

    docs = await db.slots.find({
        "parking_id": oid(parking_id),
        "vehicle_type": vehicle_type,
        "active": True
    }).to_list(500)

    return [serialize(d) for d in docs]


# --------------------------------------------------
# CHECK SLOT AVAILABILITY
# --------------------------------------------------

@app.get("/api/parking/{parking_id}/slots/availability")
async def available_slots(
    parking_id: str,
    vehicle_type: str = Query(
        default="car",
        pattern="^(car|two_wheeler)$"
    ),
    start_at: datetime = Query(...),
    end_at: datetime = Query(...)
):

    parking_oid = oid(parking_id)

    if start_at.tzinfo is None or end_at.tzinfo is None:
        raise HTTPException(
            400,
            "Use timezone-aware ISO date/time values."
        )

    start = start_at.astimezone(timezone.utc)
    end = end_at.astimezone(timezone.utc)

    if end <= start:
        raise HTTPException(
            400,
            "Departure must be after arrival."
        )

    if start <= datetime.now(timezone.utc):
        raise HTTPException(
            400,
            "Arrival must be in the future."
        )

    parking = await db.parking.find_one({
        "_id": parking_oid,
        "status": "approved"
    })

    if not parking:
        raise HTTPException(
            404,
            "Approved parking facility not found."
        )

    slot_docs = await db.slots.find({
        "parking_id": parking_oid,
        "vehicle_type": vehicle_type,
        "active": True
    }).to_list(500)

    results = []

    for slot in slot_docs:

        conflict = await db.bookings.find_one({
            "slot_id": slot["_id"],
            "status": {
                "$in": [
                    "pending_payment",
                    "confirmed",
                    "checked_in"
                ]
            },
            "start_at": {"$lt": end},
            "end_at": {"$gt": start}
        })

        results.append({
            "id": str(slot["_id"]),
            "label": slot.get("label", "Parking slot"),
            "available": conflict is None
        })

    return results


# --------------------------------------------------
# NEARBY PARKING FACILITIES
# --------------------------------------------------

@app.get("/api/parking/nearby")
async def nearby(
    lat: float = Query(ge=-90, le=90),
    lng: float = Query(ge=-180, le=180),
    radius_km: float = Query(
        default=10,
        gt=0,
        le=100
    ),
    vehicle_type: str = Query(
        default="car",
        pattern="^(car|two_wheeler)$"
    )
):

    point = {
        "type": "Point",
        "coordinates": [lng, lat]
    }

    cursor = db.parking.find({
        "status": "approved",
        "location": {
            "$near": {
                "$geometry": point,
                "$maxDistance": radius_km * 1000
            }
        }
    }).limit(100)

    results = []

    async for p in cursor:

        if (
            vehicle_type == "car"
            and not p.get("supports_car")
        ):
            continue

        if (
            vehicle_type == "two_wheeler"
            and not p.get("supports_bike")
        ):
            continue

        p["distance_m"] = round((
            (
                p["location"]["coordinates"][0] - lng
            ) ** 2 +
            (
                p["location"]["coordinates"][1] - lat
            ) ** 2
        ) ** 0.5 * 111000)

        p["available_slots"] = await db.slots.count_documents({
            "parking_id": p["_id"],
            "vehicle_type": vehicle_type,
            "active": True
        })

        results.append(serialize(p))

    return results


# --------------------------------------------------
# CREATE BOOKING
# --------------------------------------------------

@app.post("/api/bookings")
async def create_booking(
    data: BookingIn,
    user=Depends(require_role("user"))
):

    parking_id = oid(data.parking_id)
    slot_id = oid(data.slot_id)

    parking = await db.parking.find_one({
        "_id": parking_id,
        "status": "approved"
    })

    if not parking:
        raise HTTPException(
            404,
            "Approved facility not found"
        )

    slot = await db.slots.find_one({
        "_id": slot_id,
        "parking_id": parking_id,
        "vehicle_type": data.vehicle_type,
        "active": True
    })

    if not slot:
        raise HTTPException(
            404,
            "Slot not found"
        )

    start = data.start_at
    end = data.end_at

    if start.tzinfo is None or end.tzinfo is None:
        raise HTTPException(
            400,
            "Use timezone-aware ISO dates"
        )

    start = start.astimezone(timezone.utc)
    end = end.astimezone(timezone.utc)

    now = datetime.now(timezone.utc)

    if start < now:
        raise HTTPException(
            400,
            "Start time must be in the future"
        )

    if end <= start:
        raise HTTPException(
            400,
            "End time must be after start time"
        )

    overlap_query = {
        "slot_id": slot_id,
        "status": {
            "$in": [
                "pending_payment",
                "confirmed",
                "checked_in"
            ]
        },
        "start_at": {"$lt": end},
        "end_at": {"$gt": start}
    }

    if await db.bookings.find_one(overlap_query):
        raise HTTPException(
            409,
            "Slot is already booked for this time"
        )

    # Existing slot lock mechanism.
    lock = await db.slot_locks.find_one_and_update(
        {
            "_id": slot_id,
            "locked": False
        },
        {
            "$set": {
                "locked": True,
                "at": now
            }
        },
        upsert=True,
        return_document=ReturnDocument.AFTER
    )

    if not lock or lock.get("locked") is not True:
        raise HTTPException(
            409,
            "Slot is being reserved; retry"
        )

    try:

        if await db.bookings.find_one(overlap_query):
            raise HTTPException(
                409,
                "Slot is already booked for this time"
            )

        duration = (
            end - start
        ).total_seconds() / 3600

        amount = (
            0
            if parking.get("free_parking")
            else round(
                duration * parking.get("price_per_hour", 0),
                2
            )
        )

        if (
            amount > 0
            and data.payment_mode != "static_upi"
        ):
            raise HTTPException(
                400,
                "Paid reservation requires payment_mode='static_upi'."
            )

        booking = {
            "parking_id": parking_id,
            "slot_id": slot_id,
            "user_id": user["_id"],
            "owner_id": parking["owner_id"],
            "vehicle_type": data.vehicle_type,
            "start_at": start,
            "end_at": end,
            "amount": amount,
            "payment_status": (
                "not_required"
                if amount == 0
                else "pending"
            ),
            "status": (
                "confirmed"
                if amount == 0
                else "pending_payment"
            ),
            "qr_token": secrets.token_urlsafe(24),
            "created_at": now
        }

        result = await db.bookings.insert_one(booking)

        return {
            "id": str(result.inserted_id),
            "status": booking["status"],
            "amount": amount,
            "payment_status": booking["payment_status"],
            "qr_token": booking["qr_token"]
        }

    finally:

        await db.slot_locks.update_one(
            {"_id": slot_id},
            {"$set": {"locked": False}}
        )


# --------------------------------------------------
# PAYMENT SUBMISSION
# --------------------------------------------------

@app.post("/api/bookings/{booking_id}/payment")
async def submit_payment(
    booking_id: str,
    payload: dict,
    user=Depends(require_role("user"))
):

    utr = str(
        payload.get("utr", "")
    ).strip()

    if len(utr) < 8 or len(utr) > 30:
        raise HTTPException(
            400,
            "Enter a valid UPI transaction ID (8-30 characters)."
        )

    duplicate = await db.bookings.find_one({
        "utr": utr,
        "payment_status": {
            "$in": [
                "submitted",
                "verified"
            ]
        }
    })

    if duplicate:
        raise HTTPException(
            409,
            "This transaction ID has already been submitted."
        )

    result = await db.bookings.update_one(
        {
            "_id": oid(booking_id),
            "user_id": user["_id"],
            "status": "pending_payment",
            "payment_status": "pending"
        },
        {
            "$set": {
                "utr": utr,
                "payment_status": "submitted",
                "payment_submitted_at": datetime.now(timezone.utc)
            }
        }
    )

    if not result.modified_count:
        raise HTTPException(
            404,
            "Pending payment booking not found."
        )

    return {
        "message": "Payment submitted for admin verification.",
        "payment_status": "submitted"
    }


# --------------------------------------------------
# ADMIN PAYMENT MANAGEMENT
# --------------------------------------------------

@app.get("/api/admin/payments/pending")
async def pending_payments(
    user=Depends(require_role("admin"))
):

    docs = await db.bookings.find({
        "status": "pending_payment",
        "payment_status": "submitted"
    }).sort(
        "payment_submitted_at",
        1
    ).to_list(300)

    results = []

    for booking in docs:

        customer = await db.users.find_one(
            {"_id": booking["user_id"]},
            {"name": 1, "email": 1}
        )

        parking = await db.parking.find_one(
            {"_id": booking["parking_id"]},
            {"name": 1}
        )

        results.append({
            "id": str(booking["_id"]),
            "amount": booking["amount"],
            "utr": booking.get("utr"),
            "customer_name": (
                customer.get("name")
                if customer else "Unknown"
            ),
            "customer_email": (
                customer.get("email")
                if customer else ""
            ),
            "parking_name": (
                parking.get("name")
                if parking else "Unknown"
            ),
            "payment_status": booking["payment_status"]
        })

    return results


@app.post("/api/admin/payments/{booking_id}/decision")
async def decide_payment(
    booking_id: str,
    payload: dict,
    user=Depends(require_role("admin"))
):

    decision = payload.get("decision")

    if decision not in ["approved", "rejected"]:
        raise HTTPException(
            400,
            "Decision must be approved or rejected."
        )

    new_status = (
        "confirmed"
        if decision == "approved"
        else "payment_rejected"
    )

    new_payment_status = (
        "verified"
        if decision == "approved"
        else "rejected"
    )

    result = await db.bookings.update_one(
        {
            "_id": oid(booking_id),
            "status": "pending_payment",
            "payment_status": "submitted"
        },
        {
            "$set": {
                "status": new_status,
                "payment_status": new_payment_status,
                "payment_verified_at": datetime.now(timezone.utc),
                "payment_verified_by": user["_id"]
            }
        }
    )

    if not result.modified_count:
        raise HTTPException(
            404,
            "Submitted pending payment not found."
        )

    return {
        "status": new_status,
        "payment_status": new_payment_status
    }


# --------------------------------------------------
# DRIVER BOOKINGS
# --------------------------------------------------

@app.get("/api/bookings/mine")
async def my_bookings(
    user=Depends(require_role("user"))
):

    docs = await db.bookings.find(
        {"user_id": user["_id"]}
    ).sort(
        "start_at",
        -1
    ).to_list(200)

    for d in docs:

        p = await db.parking.find_one(
            {"_id": d["parking_id"]},
            {"name": 1, "address": 1}
        )

        d["parking_name"] = (
            p.get("name")
            if p else "Unknown"
        )

        d["parking_address"] = (
            p.get("address")
            if p else ""
        )

    return [serialize(d) for d in docs]


# --------------------------------------------------
# OWNER BOOKINGS
# --------------------------------------------------

@app.get("/api/owner/bookings")
async def owner_bookings(
    user=Depends(require_role("owner"))
):

    docs = await db.bookings.find(
        {"owner_id": user["_id"]}
    ).sort(
        "start_at",
        -1
    ).to_list(300)

    return [serialize(d) for d in docs]


# --------------------------------------------------
# QR CODE GENERATION
# --------------------------------------------------

@app.get("/api/bookings/{booking_id}/qr")
async def booking_qr(
    booking_id: str,
    user=Depends(current_user)
):

    booking = await db.bookings.find_one({
        "_id": oid(booking_id)
    })

    if not booking or (
        booking["user_id"] != user["_id"]
        and booking["owner_id"] != user["_id"]
    ):
        raise HTTPException(
            404,
            "Booking not found"
        )

    img = qrcode.make(booking["qr_token"])

    buffer = io.BytesIO()

    img.save(
        buffer,
        format="PNG"
    )

    buffer.seek(0)

    return StreamingResponse(
        buffer,
        media_type="image/png"
    )


# --------------------------------------------------
# OWNER QR VERIFICATION
# --------------------------------------------------

@app.post("/api/bookings/{booking_id}/verify")
async def verify_booking(
    booking_id: str,
    payload: dict,
    user=Depends(require_role("owner"))
):

    token = payload.get("qr_token", "")

    booking = await db.bookings.find_one({
        "_id": oid(booking_id),
        "owner_id": user["_id"]
    })

    if not booking or booking["qr_token"] != token:
        raise HTTPException(
            400,
            "Invalid booking QR"
        )

    if booking["status"] != "confirmed":
        raise HTTPException(
            409,
            "Booking is not confirmable"
        )

    await db.bookings.update_one(
        {"_id": booking["_id"]},
        {
            "$set": {
                "status": "checked_in",
                "checked_in_at": datetime.now(timezone.utc)
            }
        }
    )

    return {
        "status": "checked_in",
        "message": "QR verified"
    }


# --------------------------------------------------
# ADMIN PARKING APPROVAL
# --------------------------------------------------

@app.get("/api/admin/parking/pending")
async def pending_parking(
    user=Depends(require_role("admin"))
):

    docs = await db.parking.find({
        "status": "pending"
    }).sort(
        "created_at",
        1
    ).to_list(300)

    return [serialize(d) for d in docs]


@app.post("/api/admin/parking/{parking_id}/decision")
async def decide_parking(
    parking_id: str,
    data: DecisionIn,
    user=Depends(require_role("admin"))
):

    result = await db.parking.update_one(
        {
            "_id": oid(parking_id),
            "status": "pending"
        },
        {
            "$set": {
                "status": data.decision,
                "admin_note": data.note,
                "reviewed_at": datetime.now(timezone.utc),
                "reviewed_by": user["_id"]
            }
        }
    )

    if not result.modified_count:
        raise HTTPException(
            404,
            "Pending facility not found"
        )

    return {
        "status": data.decision
    }


# --------------------------------------------------
# ADMIN DASHBOARD SUMMARY
# --------------------------------------------------

@app.get("/api/admin/summary")
async def admin_summary(
    user=Depends(require_role("admin"))
):

    return {
        "users": await db.users.count_documents({}),
        "parking_total": await db.parking.count_documents({}),
        "parking_pending": await db.parking.count_documents({
            "status": "pending"
        }),
        "bookings": await db.bookings.count_documents({})
    }
