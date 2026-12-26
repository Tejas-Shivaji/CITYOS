from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "CITYOS Smart City Digital Twin"
    version: str = "1.0.0"
    database_url: str = "sqlite:///./cityos.db"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    cors_origins: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5195",
        "http://127.0.0.1:5195",
    ]
    log_level: str = "INFO"

    # Simulation safety & determinism limits
    max_simulation_steps_per_request: int = 360
    max_demand_multiplier: float = 3.0
    min_demand_multiplier: float = 0.2
    max_speed_multiplier: float = 10.0
    min_speed_multiplier: float = 0.25
    default_seed: int = 20261128

    model_config = SettingsConfigDict(
        env_file=str(Path(__file__).resolve().parents[2] / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def gemini_configured(self) -> bool:
        return bool(self.gemini_api_key and self.gemini_api_key.strip())


settings = Settings()
