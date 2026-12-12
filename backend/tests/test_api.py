from __future__ import annotations

from pathlib import Path
from fastapi.testclient import TestClient

from tests.conftest import make_image_bytes


FIXTURES_DIR = Path(__file__).resolve().parent / "fixtures"


def test_health_endpoint(client: TestClient):
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["detectors"]["haar"]["available"] is True
    assert body["detectors"]["yunet"]["available"] is True


def test_single_image_detection_download_and_temp_cleanup(client: TestClient, test_settings):
    raw = (FIXTURES_DIR / "single_face.jpg").read_bytes()
    resp = client.post(
        "/api/v1/detection/image",
        files={"file": ("portrait.jpg", raw, "image/jpeg")},
        data={"method": "yunet", "score_threshold": "0.6"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["face_count"] == 1
    assert data["average_confidence"] is not None
    assert 0.6 <= data["average_confidence"] <= 1.0
    assert data["annotated_image_base64"].startswith("data:image/png;base64,")
    assert len(data["boxes"]) == 1

    # Verify temporary upload file was cleaned up immediately
    temp_files = list(test_settings.resolved_temp_dir.iterdir())
    assert temp_files == []

    # Verify download endpoint returns PNG
    dl = client.get(data["download_url"])
    assert dl.status_code == 200
    assert dl.headers["content-type"] == "image/png"
    assert dl.content[:8] == b"\x89PNG\r\n\x1a\n"

    # Verify detail & history & stats
    detail = client.get(f"/api/v1/detection/{data['detection_id']}")
    assert detail.status_code == 200
    assert detail.json()["detection_id"] == data["detection_id"]

    hist = client.get("/api/v1/detection/history")
    assert hist.status_code == 200
    assert hist.json()["total"] == 1

    stats = client.get("/api/v1/stats")
    assert stats.status_code == 200
    s = stats.json()
    assert s["total_images_processed"] == 1
    assert s["total_faces_detected"] == 1

    # Delete removes both DB row and output file
    deleted = client.delete(f"/api/v1/detection/{data['detection_id']}")
    assert deleted.status_code == 200
    assert client.get(f"/api/v1/detection/{data['detection_id']}").status_code == 404
    assert client.get(data["download_url"]).status_code == 404


def test_invalid_corrupted_empty_and_path_traversal_rejected(client: TestClient):
    # Empty file
    r_empty = client.post(
        "/api/v1/detection/image",
        files={"file": ("empty.jpg", b"", "image/jpeg")},
        data={"method": "haar"},
    )
    assert r_empty.status_code == 400

    # Invalid extension
    r_ext = client.post(
        "/api/v1/detection/image",
        files={"file": ("notes.txt", b"hello", "text/plain")},
        data={"method": "haar"},
    )
    assert r_ext.status_code == 400

    # Corrupted bytes with .png extension
    r_corrupt = client.post(
        "/api/v1/detection/image",
        files={"file": ("corrupt.png", b"\x89PNGcorruptedbytes", "image/png")},
        data={"method": "yunet"},
    )
    assert r_corrupt.status_code == 400

    # Path traversal attempt in detection_id
    r_trav = client.get("/api/v1/detection/..%2F..%2Fetc%2Fpasswd")
    assert r_trav.status_code in (400, 404)

    r_bad_id = client.get("/api/v1/detection/not-a-uuid")
    assert r_bad_id.status_code == 400


def test_batch_detection_mixed_valid_and_invalid(client: TestClient):
    multi = (FIXTURES_DIR / "multi_face.jpg").read_bytes()
    blank = make_image_bytes(240, 240, fmt="PNG")
    resp = client.post(
        "/api/v1/detection/batch",
        files=[
            ("files", ("group.jpg", multi, "image/jpeg")),
            ("files", ("blank.png", blank, "image/png")),
            ("files", ("broken.jpg", b"invalid", "image/jpeg")),
        ],
        data={"method": "compare"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["total_files"] == 3
    assert body["succeeded"] == 2
    assert body["failed"] == 1
    assert body["total_faces"] == 3
    assert body["results"][0]["detection"]["comparison"]["yunet"]["face_count"] == 3
    assert body["results"][0]["detection"]["comparison"]["haar"]["face_count"] == 3
    assert body["results"][2]["status"] == "error"
