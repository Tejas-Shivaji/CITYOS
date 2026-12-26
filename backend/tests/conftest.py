import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app, bootstrap_database_and_engine
from app.simulation.engine import simulation_engine


@pytest.fixture(scope="function")
def test_db_session_factory():
    eng = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
        future=True,
    )
    Base.metadata.create_all(bind=eng)
    TestingSessionLocal = sessionmaker(bind=eng, autoflush=False, autocommit=False, expire_on_commit=False)

    # Reset singleton simulation engine cleanly before each test
    simulation_engine.pause()
    simulation_engine.active_scenario_id = "SCEN-A"
    simulation_engine.active_scenario_name = "Normal Weekday Traffic"
    simulation_engine.reset(warm_up_steps=8, reset_infrastructure=True)

    with TestingSessionLocal() as db:
        bootstrap_database_and_engine(db)

    def _override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _override_get_db
    yield TestingSessionLocal
    app.dependency_overrides.clear()
    eng.dispose()


@pytest.fixture(scope="function")
def client(test_db_session_factory):
    with TestClient(app) as c:
        yield c
