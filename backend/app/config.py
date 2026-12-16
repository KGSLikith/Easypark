from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    mongodb_url: str = "mongodb://localhost:27017"
    mongodb_db: str = "easypark"
    jwt_secret: str = "development-only-change-me"
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = 1440
    frontend_origin: str = "http://localhost:5173"
    admin_email: str = "admin@easypark.local"
    admin_password: str = "ChangeThisAdminPassword123!"
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

settings = Settings()
