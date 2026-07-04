import sys
from fastapi.testclient import TestClient

sys.path.insert(0, ".")
from main import app

client = TestClient(app)
client.__enter__()

def expect(cond, msg):
    status_word = "OK " if cond else "FAIL"
    print(f"[{status_word}] {msg}")
    if not cond:
        raise SystemExit(1)

r = client.get("/health")
expect(r.status_code == 200, "health check")

r = client.get("/articles/")
expect(r.status_code == 200 and r.json()["items"] == [], "guest can list articles")

r = client.post("/auth/register", json={"name": "Alice", "email": "alice@example.com", "password": "alicepass"})
expect(r.status_code == 201, f"register alice ({r.text})")

r = client.post("/auth/register", json={"name": "Bob", "email": "bob@example.com", "password": "bobpass"})
expect(r.status_code == 201, f"register bob ({r.text})")

r = client.post("/auth/register", json={"name": "Alice2", "email": "alice@example.com", "password": "x"})
expect(r.status_code == 400, "duplicate email rejected")

r = client.post("/auth/login", data={"username": "alice@example.com", "password": "alicepass"})
expect(r.status_code == 200, f"alice login ({r.text})")
alice_token = r.json()["access_token"]
alice_headers = {"Authorization": f"Bearer {alice_token}"}

r = client.post("/auth/login", data={"username": "alice@example.com", "password": "WRONG"})
expect(r.status_code == 401, "wrong password rejected")

r = client.post("/auth/login", data={"username": "bob@example.com", "password": "bobpass"})
bob_token = r.json()["access_token"]
bob_headers = {"Authorization": f"Bearer {bob_token}"}

r = client.post("/auth/login", data={"username": "moderator@example.com", "password": "moderator123"})
expect(r.status_code == 200, f"moderator login ({r.text})")
mod_token = r.json()["access_token"]
mod_headers = {"Authorization": f"Bearer {mod_token}"}

r = client.post("/articles/", json={"title": "x", "content": "y"})
expect(r.status_code == 401, "guest cannot create article")

r = client.post(
    "/articles/",
    json={"title": "Hello World", "content": "First post!", "category": "general", "tags": ["intro", "test"]},
    headers=alice_headers,
)
expect(r.status_code == 201, f"alice creates article ({r.text})")
article = r.json()
article_id = article["id"]
expect(article["author"]["name"] == "Alice", "article author is alice")
expect(set(article["tags"]) == {"intro", "test"}, "tags round-trip correctly")

r1 = client.get(f"/articles/{article_id}")
r2 = client.get(f"/articles/{article_id}")
expect(r2.json()["views"] == r1.json()["views"] + 1, "views increment on read")

r = client.patch(f"/articles/{article_id}", json={"title": "Hacked"}, headers=bob_headers)
expect(r.status_code == 403, "bob cannot edit alice's article")

r = client.delete(f"/articles/{article_id}", headers=bob_headers)
expect(r.status_code == 403, "bob cannot delete alice's article")

r = client.patch(f"/articles/{article_id}", json={"title": "Hello World (edited)"}, headers=alice_headers)
expect(r.status_code == 200 and r.json()["title"] == "Hello World (edited)", "alice edits her own article")

r = client.patch(f"/articles/{article_id}", json={"title": "Moderated title"}, headers=mod_headers)
expect(r.status_code == 200, "moderator edits alice's article")

r = client.post(f"/articles/{article_id}/comments", json={"text": "nice!"})
expect(r.status_code == 401, "guest cannot comment")

r = client.post(f"/articles/{article_id}/comments", json={"text": "Nice post, Alice!"}, headers=bob_headers)
expect(r.status_code == 201, f"bob comments on alice's article ({r.text})")
comment_id = r.json()["id"]

r = client.get(f"/articles/{article_id}/comments")
expect(r.status_code == 200 and r.json()["total"] == 1, "guest reads comments")

r = client.put(f"/comments/{comment_id}", json={"text": "edited by alice"}, headers=alice_headers)
expect(r.status_code == 403, "alice cannot edit bob's comment")

r = client.put(f"/comments/{comment_id}", json={"text": "edited by bob"}, headers=bob_headers)
expect(r.status_code == 200, "bob edits his own comment")

r = client.delete(f"/comments/{comment_id}", headers=mod_headers)
expect(r.status_code == 204, "moderator deletes bob's comment")

r = client.delete(f"/articles/{article_id}", headers=mod_headers)
expect(r.status_code == 204, "moderator deletes alice's article")

r = client.post("/auth/forgot-password", json={"email": "alice@example.com"})
expect(r.status_code == 200, "forgot-password returns 200")

from database import SessionLocal
from models import User

db = SessionLocal()
alice = db.query(User).filter(User.email == "alice@example.com").first()
reset_token = alice.reset_token
db.close()
expect(bool(reset_token), "reset token was generated and stored")

r = client.post("/auth/reset-password", json={"token": reset_token, "new_password": "newalicepass"})
expect(r.status_code == 200, "password reset succeeds")

r = client.post("/auth/login", data={"username": "alice@example.com", "password": "alicepass"})
expect(r.status_code == 401, "old password no longer works")

r = client.post("/auth/login", data={"username": "alice@example.com", "password": "newalicepass"})
expect(r.status_code == 200, "new password works")

for i in range(5):
    client.post(
        "/articles/",
        json={"title": f"Post {i}", "content": "body"},
        headers=bob_headers,
    )
r = client.get("/articles/?skip=0&limit=2")
expect(r.status_code == 200 and len(r.json()["items"]) == 2 and r.json()["total"] == 5, "pagination works")

print("\nALL TESTS PASSED")
