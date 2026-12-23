"""API tests against a throwaway SQLite database and media folder.

Run from backend/:  python -m pytest -q
"""
import io
import os
import tempfile

import pytest

_tmp = tempfile.mkdtemp(prefix="aisb-test-")
os.environ.update(DATA_DIR=_tmp, DATABASE_URL="", STORAGE="local", ADMIN_TOKEN="secret", SEED_ON_START="1")

from fastapi.testclient import TestClient  # noqa: E402
from PIL import Image as PILImage  # noqa: E402

from app.main import app  # noqa: E402

ADMIN = {"X-Admin-Token": "secret"}


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def make_jpeg(w=2400, h=1600, color=(200, 80, 40)) -> bytes:
    buf = io.BytesIO()
    PILImage.new("RGB", (w, h), color).save(buf, "JPEG", quality=90)
    return buf.getvalue()


def test_seeded_catalogue(client):
    page = client.get("/api/images", params={"page_size": 12}).json()
    assert page["total"] == 30 and len(page["items"]) == 12 and page["has_more"]
    # Newest first matches ARC-1's catalogue order; the first three are the prints in the video.
    assert [i["code"] for i in page["items"][:3]] == ["ARC-0", "ARC-1", "ARC-2"]
    img = page["items"][0]
    assert img["kind"] == "photo" and img["moods"] == ["festive", "bold"]
    for key in ("url", "thumb_url", "preview_url"):
        r = client.get(img[key])
        assert r.status_code == 200 and r.headers["content-type"] == "image/webp"
        assert "immutable" in r.headers["cache-control"]
    cats = client.get("/api/categories").json()
    assert [c["name"] for c in cats] == ["Festivals", "Travel", "Cities", "Business", "People", "Food", "Lifestyle"]
    assert sum(c["count"] for c in cats) == 30 and all(c["cover_url"] for c in cats)
    cols = client.get("/api/collections").json()
    assert [(c["slug"], c["count"]) for c in cols] == [
        ("festivals-of-india", 5), ("across-india", 10), ("at-work", 5), ("indian-flavours", 5)]
    kinds = client.get("/api/images", params={"kind": "illustration"}).json()
    assert kinds["total"] == 18


def test_search_and_filters(client):
    assert client.get("/api/images", params={"q": "diwali"}).json()["total"] == 3
    assert client.get("/api/images", params={"q": "fam"}).json()["total"] >= 2  # prefix match
    # Filler words are ignored and plurals match the singular.
    assert client.get("/api/images", params={"q": "show me families"}).json()["total"] == \
        client.get("/api/images", params={"q": "family"}).json()["total"] > 0
    assert client.get("/api/images", params={"q": "diyas"}).json()["total"] >= 2
    # "photos" in the query restricts the type.
    holi_photos = client.get("/api/images", params={"q": "holi photos"}).json()
    assert holi_photos["total"] == 1 and holi_photos["items"][0]["code"] == "ARC-0"
    assert client.get("/api/images", params={"q": "indian"}).json()["total"] == 30
    assert client.get("/api/images", params={"q": "!!!"}).json()["total"] == 0
    assert client.get("/api/images", params={"q": "zzzz"}).json()["total"] == 0
    assert client.get("/api/images", params={"q": '"); DROP TABLE images; --'}).status_code == 200
    travel = client.get("/api/images", params={"category": "travel"}).json()
    assert travel["total"] == 6 and all(i["category_slug"] == "travel" for i in travel["items"])
    assert client.get("/api/images", params={"collection": "at-work"}).json()["total"] == 5
    cart = client.get("/api/images", params={"codes": "ARC-9,ARC-c93d"}).json()
    assert cart["total"] == 2
    assert client.get("/api/images", params={"codes": ""}).json()["total"] == 0


def test_moods_random_and_recommend(client):
    calm = client.get("/api/images", params={"mood": "calm", "page_size": 50}).json()
    assert calm["total"] == 8 and all("calm" in i["moods"] for i in calm["items"])
    assert client.get("/api/images", params={"q": "festive"}).json()["total"] >= 5  # moods are searchable
    assert client.get("/api/images", params={"mood": "sad"}).status_code == 422
    rnd = client.get("/api/images", params={"sort": "random", "page_size": 30})
    assert rnd.json()["total"] == 30 and rnd.headers["cache-control"] == "private, no-store"

    recs = client.get("/api/images/recommend", params={"codes": "ARC-4,ARC-9"}).json()
    codes = [r["code"] for r in recs]
    assert codes and "ARC-4" not in codes and "ARC-9" not in codes
    assert recs[0]["category"] == "Food"
    assert client.get("/api/images/recommend", params={"codes": "nope"}).json() == []


def test_preview_download(client):
    before = client.get("/api/images/ARC-1").json()["downloads"]
    r = client.get("/api/images/ARC-1/preview")
    assert r.status_code == 200 and r.headers["content-type"] == "image/jpeg"
    assert 'filename="AIStockBazar-ARC-1-preview.jpg"' in r.headers["content-disposition"]
    with PILImage.open(io.BytesIO(r.content)) as p:
        assert p.format == "JPEG" and max(p.size) <= 1600
    assert client.get("/api/images/ARC-1").json()["downloads"] == before + 1
    assert client.get("/api/images/ARC-nope/preview").status_code == 404


def test_upload_edit_delete(client):
    files = {"file": ("holi.jpg", make_jpeg(), "image/jpeg")}
    form = {"title": "Holi in Mathura", "category": "festivals", "tags": "Holi, colours ,holi", "moods": "bold, festive"}
    assert client.post("/api/images", files=files, data=form).status_code == 401

    r = client.post("/api/images", files=files, data=form, headers=ADMIN)
    assert r.status_code == 201, r.text
    img = r.json()
    assert img["code"].startswith("AB-25") and img["tags"] == ["colours", "holi"]
    assert img["moods"] == ["festive", "bold"]
    assert (img["width"], img["height"], img["orientation"]) == (2400, 1600, "landscape")
    with PILImage.open(io.BytesIO(client.get(img["preview_url"]).content)) as p:
        assert max(p.size) == 1600
    with PILImage.open(io.BytesIO(client.get(img["thumb_url"]).content)) as p:
        assert max(p.size) == 480
    assert client.get("/api/images", params={"q": "mathura"}).json()["total"] == 1

    # The same file again is refused.
    dup = client.post("/api/images", files=files, data=form, headers=ADMIN)
    assert dup.status_code == 409 and img["code"] in dup.json()["detail"]

    # Unknown mood.
    odd = client.post("/api/images", files={"file": ("x.jpg", make_jpeg(300, 200), "image/jpeg")},
                      data={**form, "moods": "gloomy"}, headers=ADMIN)
    assert odd.status_code == 422 and "gloomy" in odd.json()["detail"]

    # Not an image.
    bad = client.post("/api/images", files={"file": ("x.jpg", b"not an image", "image/jpeg")}, data=form, headers=ADMIN)
    assert bad.status_code == 415

    # Originals are private.
    assert client.get(f"/api/images/{img['code']}/download").status_code == 401
    dl = client.get(f"/api/images/{img['code']}/download", headers=ADMIN)
    assert dl.status_code == 200 and dl.content[:2] == b"\xff\xd8"

    r = client.patch(f"/api/images/{img['code']}", json={"title": "Holi in Vrindavan", "status": "draft", "moods": ["calm"]}, headers=ADMIN)
    assert r.status_code == 200 and r.json()["title"] == "Holi in Vrindavan" and r.json()["moods"] == ["calm"]
    assert client.get("/api/images", params={"q": "vrindavan"}).json()["total"] == 0  # drafts are hidden
    assert client.get(f"/api/images/{img['code']}").status_code == 404
    client.patch(f"/api/images/{img['code']}", json={"status": "published"}, headers=ADMIN)
    assert client.get("/api/images", params={"q": "vrindavan"}).json()["total"] == 1
    assert client.get("/api/images", params={"q": "mathura"}).json()["total"] == 0

    assert client.delete(f"/api/images/{img['code']}", headers=ADMIN).status_code == 204
    assert client.get(f"/api/images/{img['code']}").status_code == 404
    assert client.get(img["thumb_url"]).status_code == 404


def test_bulk_upload_and_similar(client):
    files = [("files", (f"street_food_{i}.jpg", make_jpeg(800, 1200, (i * 40, 90, 120)), "image/jpeg")) for i in range(3)]
    r = client.post("/api/images/bulk", files=files, data={"category": "food", "tags": "street food,chaat"}, headers=ADMIN)
    assert r.status_code == 201, r.text
    body = r.json()
    assert len(body["created"]) == 3 and not body["errors"]
    assert body["created"][0]["title"].startswith("Street food")
    assert body["created"][0]["orientation"] == "portrait"
    sim = client.get(f"/api/images/{body['created'][0]['code']}/similar", params={"limit": 4}).json()
    # The two other street-food uploads share both tags, so they come first.
    assert len(sim) == 4 and {s["code"] for s in sim[:2]} == {c["code"] for c in body["created"][1:]}


def test_collections_admin(client):
    r = client.post("/api/collections", headers=ADMIN, json={
        "name": "Rajasthan diaries", "codes": ["ARC-c93d", "ARC-11"], "cover_code": "ARC-c93d"})
    assert r.status_code == 201 and r.json()["count"] == 2 and r.json()["cover_url"]
    r = client.post("/api/collections/rajasthan-diaries/images", headers=ADMIN, json={"remove": ["ARC-11"]})
    assert r.json()["count"] == 1


def test_newsletter(client):
    assert client.post("/api/newsletter", json={"email": "a@b.co"}).json()["message"].startswith("Subscribed")
    assert "already" in client.post("/api/newsletter", json={"email": "A@b.co"}).json()["message"]
    assert client.post("/api/newsletter", json={"email": "nope"}).status_code == 422


def test_admin_session_and_drafts(client):
    anon = client.get("/api/admin/session").json()
    assert anon["ok"] is False and anon["setup_needs_token"] is True
    s = client.get("/api/admin/session", headers=ADMIN).json()
    assert s["ok"] and s["role"] == "owner" and s["protected"] and s["max_upload_mb"] > 0 and "image/jpeg" in s["types"]
    assert s["moods"] == ["calm", "festive", "warm", "bold"]

    files = {"file": ("draft.jpg", make_jpeg(900, 600, (10, 200, 90)), "image/jpeg")}
    r = client.post("/api/images", files=files, headers=ADMIN,
                    data={"title": "Draft street scene", "category": "cities", "status": "draft"})
    code = r.json()["code"]
    assert r.json()["status"] == "draft"
    assert client.get("/api/images", params={"status": "draft"}).status_code == 401
    drafts = client.get("/api/images", params={"status": "draft"}, headers=ADMIN)
    assert drafts.headers["cache-control"] == "private, no-store"
    assert code in [i["code"] for i in drafts.json()["items"]]
    everything = client.get("/api/images", params={"status": "all", "page_size": 100}, headers=ADMIN).json()
    public = client.get("/api/images", params={"page_size": 100}).json()
    assert everything["total"] == public["total"] + drafts.json()["total"]
    client.delete(f"/api/images/{code}", headers=ADMIN)


def test_known_files_for_resumable_pushes(client):
    import hashlib

    data = make_jpeg(color=(12, 140, 90))
    digest = hashlib.sha256(data).hexdigest()
    other = "0" * 64
    body = {"sha256": [digest, other]}
    assert client.post("/api/admin/known", json=body).status_code == 401
    assert client.post("/api/admin/known", json=body, headers=ADMIN).json() == {"known": {}}

    made = client.post(
        "/api/images", headers=ADMIN, files={"file": ("teal.jpg", data, "image/jpeg")},
        data={"title": "Teal test card", "category": "travel"},
    ).json()
    known = client.post("/api/admin/known", json=body, headers=ADMIN).json()["known"]
    assert known == {digest: made["code"]}
    # The same file again is refused as a duplicate, which uploaders treat as "already there".
    again = client.post(
        "/api/images", headers=ADMIN, files={"file": ("teal-again.jpg", data, "image/jpeg")},
        data={"title": "Teal test card", "category": "travel"},
    )
    assert again.status_code == 409
    assert client.post("/api/admin/known", json={"sha256": ["not-a-hash"]}, headers=ADMIN).status_code == 422
    client.delete(f"/api/images/{made['code']}", headers=ADMIN)


def test_parallel_uploads_do_not_lock(client):
    """Several uploads saving at once all succeed (SQLite used to refuse some with "database is locked")."""
    from concurrent.futures import ThreadPoolExecutor

    def up(i):
        return client.post(
            "/api/images", headers=ADMIN, files={"file": (f"p{i}.jpg", make_jpeg(800, 600, (i * 9 % 256, 30, 200)), "image/jpeg")},
            data={"title": f"Parallel {i}", "category": "travel", "tags": f"parallel,t{i}"},
        )

    with ThreadPoolExecutor(6) as pool:
        results = list(pool.map(up, range(18)))
    assert [r.status_code for r in results] == [201] * 18
    for r in results:
        client.delete(f"/api/images/{r.json()['code']}", headers=ADMIN)
