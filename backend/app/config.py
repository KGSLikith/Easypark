
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # MongoDB
    mongodb_url: str = "mongodb://localhost:27017"
    mongodb_db: str = "easypark"

    # JWT Authentication
    jwt_secret: str = "development-only-change-me"
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = 1440

    # Frontend
    frontend_origin: str = "http://localhost:5173"

    # Admin
    admin_email: str = "admin@easypark.local"
    admin_password: str = "ChangeThisAdminPassword123!"

    # Gmail SMTP - OTP Email
    smtp_host: str = "smtp.gmail.com"
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from: str = ""

    # Google OAuth
    google_client_id: str = ""

    model_config = SettingsConfigDict(
        env_file=".env",
        extra="ignore"
    )


settings = Settings()
