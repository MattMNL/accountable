from fastapi.testclient import TestClient


def test_stages_with_their_usual_probabilities(client: TestClient) -> None:
    body = client.get("/api/meta").json()
    assert [(s["id"], s["name"], s["probability"]) for s in body["stages"]] == [
        ("new", "New", 10),
        ("qualified", "Qualified", 25),
        ("proposal", "Proposal", 50),
        ("negotiation", "Negotiation", 75),
        ("won", "Won", 100),
        ("lost", "Lost", 0),
    ]
    assert body["open_stages"] == ["new", "qualified", "proposal", "negotiation"]


def test_statuses_types_and_industries(client: TestClient) -> None:
    body = client.get("/api/meta").json()
    assert [s["name"] for s in body["statuses"]] == ["Lead", "Qualified", "Customer"]
    assert [t["name"] for t in body["activity_types"]] == ["Note", "Call", "Email", "Meeting"]
    assert len(body["industries"]) == 15
    assert body["industries"][0] == "Software & IT"
    assert body["industries"][-1] == "Other"
