from pydantic import BaseModel, EmailStr, Field, field_validator
from datetime import datetime
from typing import Literal

class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)
    role: Literal["user", "owner"] = "user"

class LoginIn(BaseModel):
    email: EmailStr
    password: str

class ParkingIn(BaseModel):
    name: str = Field(min_length=3, max_length=120)
    address: str = Field(min_length=5, max_length=300)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    description: str = ""
    supports_car: bool = True
    supports_bike: bool = True
    free_parking: bool = False
    price_per_hour: float = Field(default=0, ge=0)
    currency: str = "INR"

class SlotIn(BaseModel):
    vehicle_type: Literal["car", "two_wheeler"]
    count: int = Field(ge=1, le=500)
    label_prefix: str = "Slot"

class BookingIn(BaseModel):
    parking_id: str
    slot_id: str
    vehicle_type: Literal["car", "two_wheeler"]
    start_at: datetime
    end_at: datetime
    payment_mode: Literal["free", "static_upi"] = "free"

    @field_validator("end_at")
    @classmethod
    def end_after_start(cls, v, info):
        start = info.data.get("start_at")
        if start and v <= start:
            raise ValueError("End time must be after start time")
        return v

class DecisionIn(BaseModel):
    decision: Literal["approved", "rejected"]
    note: str = ""


class ForgotPasswordIn(BaseModel):
    email: EmailStr


class VerifyResetOTPIn(BaseModel):
    email: EmailStr
    otp: str = Field(min_length=6, max_length=6, pattern=r"^[0-9]{6}$")


class ResetPasswordIn(BaseModel):
    email: EmailStr
    reset_token: str
    new_password: str = Field(min_length=8, max_length=72)

