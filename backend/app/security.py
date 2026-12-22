
from datetime import datetime, timedelta, timezone
from jose import jwt, JWTError
from passlib.context import CryptContext
from fastapi import Depends, HTTPException
from fastapi.security import OAuth2PasswordBearer
from bson import ObjectId
from .config import settings
from .database import db

pwd_context = CryptContext(
    schemes=["bcrypt"],
    deprecated="auto"
)

oauth2 = OAuth2PasswordBearer(
    tokenUrl="/api/auth/login"
)


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(password: str, hashed: str) -> bool:
    return pwd_context.verify(password, hashed)


def create_token(user_id: str, role: str) -> str:

    expiry = datetime.now(timezone.utc) + timedelta(
        minutes=settings.access_token_minutes
    )

    return jwt.encode(
        {
            "sub": user_id,
            "role": role,
            "exp": expiry
        },
        settings.jwt_secret,
        algorithm=settings.jwt_algorithm
    )


async def current_user(token: str = Depends(oauth2)):

    error = HTTPException(
        status_code=401,
        detail="Invalid or expired authentication token",
        headers={"WWW-Authenticate": "Bearer"}
    )

    try:

        payload = jwt.decode(
            token,
            settings.jwt_secret,
            algorithms=[settings.jwt_algorithm]
        )

        uid = payload.get("sub")

        if not uid:
            raise error

        user = await db.users.find_one({
            "_id": ObjectId(uid)
        })

        if not user:
            raise error

        return user

    except Exception:
        raise error


def require_role(*roles):

    async def checker(user=Depends(current_user)):

        if user["role"] not in roles:
            raise HTTPException(
                status_code=403,
                detail="Insufficient permissions"
            )

        return user

    return checker
