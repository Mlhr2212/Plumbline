"""An ignored or accepted drift must not come back as a new incident."""
import pytest

from app.api.deps import get_pipeline, get_repositories
from app.config.settings import Settings, get_settings
from app.domain.models import DriftStatus
from app.main import create_app
from app.repositories.dynamodb import DynamoDriftRepository, _to_ddb
from app.repositories.factory import build_repositories
from app.services.drift.pipeline import IngestionPipeline
from fastapi.testclient import TestClient
from tests.conftest import ingest_payload, load_fixture
from tests.test_sqlite_repos import _event


@pytest.fixture(params=["memory", "sqlite"])
def client(request, tmp_path):
    settings = Settings(storage_backend=request.param, attribution_enabled=False,
                        sqlite_path=str(tmp_path / "plumbline.db"))
    repos = build_repositories(settings)
    app = create_app()
    app.dependency_overrides[get_settings] = lambda: settings
    app.dependency_overrides[get_repositories] = lambda: repos
    app.dependency_overrides[get_pipeline] = (
        lambda: IngestionPipeline(settings, repos))
    return TestClient(app)


def _ssh_plan(port: int = 22) -> dict:
    plan = load_fixture("plan_sg_ssh_open.json")
    rule = plan["resource_drift"][0]["change"]["after"]["ingress"][1]
    rule["from_port"] = rule["to_port"] = port
    return plan


def _scan(client, plan, exit_code=2):
    r = client.post("/api/v1/scans/ingest",
                    json=ingest_payload(plan, exit_code=exit_code))
    assert r.status_code == 200


def _drifts(client):
    return client.get("/api/v1/drifts").json()["items"]


def _decide(client, action):
    [d] = _drifts(client)
    assert client.post(f"/api/v1/drifts/{d['id']}/{action}",
                       json={}).status_code == 200
    return d["id"]


DECISIONS = pytest.mark.parametrize(
    "action,status", [("ignore", "IGNORED"), ("accept", "ACCEPTED")])


@DECISIONS
def test_same_change_keeps_decision(client, action, status):
    _scan(client, _ssh_plan())
    drift_id = _decide(client, action)
    _scan(client, _ssh_plan())
    _scan(client, _ssh_plan())

    [d] = _drifts(client)
    assert (d["id"], d["status"], d["scan_count"]) == (drift_id, status, 3)


@DECISIONS
def test_different_change_opens_incident(client, action, status):
    _scan(client, _ssh_plan())
    drift_id = _decide(client, action)
    _scan(client, _ssh_plan(port=2222))

    by_id = {d["id"]: d["status"] for d in _drifts(client)}
    assert by_id.pop(drift_id) == status
    assert list(by_id.values()) == ["OPEN"]


def test_returning_to_decided_change_closes_the_newer_incident(client):
    _scan(client, _ssh_plan())
    drift_id = _decide(client, "ignore")
    _scan(client, _ssh_plan(port=2222))
    _scan(client, _ssh_plan())

    by_id = {d["id"]: d["status"] for d in _drifts(client)}
    assert by_id.pop(drift_id) == "IGNORED"
    assert list(by_id.values()) == ["SUPERSEDED"]


def test_decision_holds_after_a_clean_scan(client):
    _scan(client, _ssh_plan())
    _decide(client, "ignore")
    _scan(client, load_fixture("plan_no_drift.json"), exit_code=0)
    _scan(client, _ssh_plan())
    assert [d["status"] for d in _drifts(client)] == ["IGNORED"]


def test_hidden_values_reopen_because_they_cannot_be_compared(client):
    """Two different secrets redact to the same diff, so never suppress one."""
    plan = load_fixture("plan_sensitive_attr.json")
    _scan(client, plan)
    _decide(client, "ignore")
    plan["resource_drift"][0]["change"]["after"]["password"] = "another-value"
    _scan(client, plan)
    assert sorted(d["status"] for d in _drifts(client)) == ["IGNORED", "OPEN"]


def test_dynamodb_find_decided():
    class Table:
        items: list = []

        def query(self, **_):
            return {"Items": self.items}

    table = Table()
    repo = DynamoDriftRepository(table)

    def store(*statuses):
        table.items = [_to_ddb(_event(id=s.value, status=s).model_dump(mode="json"))
                       for s in statuses]

    store(DriftStatus.OPEN, DriftStatus.RESOLVED, DriftStatus.SUPERSEDED)
    assert repo.find_decided("fp1") is None
    for status in (DriftStatus.IGNORED, DriftStatus.ACCEPTED):
        store(DriftStatus.RESOLVED, status)
        assert repo.find_decided("fp1").id == status.value
