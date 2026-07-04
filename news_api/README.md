# Mini-Blog News API

FastAPI + SQLite (SQLAlchemy) RESTful API with JWT auth and Role-Based
Access Control, built for the "Платформа для публікації новин (Mini-Blog)"
assignment.

## Structure

```
news_api/
├── main.py              # FastAPI app, CORS, static files, startup seed
├── database.py          # SQLAlchemy engine/session (SQLite, check_same_thread=False)
├── models.py             # ORM models: User, Article, Comment
├── schemas.py            # Pydantic Create / Update / Out schemas
├── security.py           # Password hashing (bcrypt), JWT, auth dependencies
├── requirements.txt
├── test_flow.py          # End-to-end integration test (run with pytest or python)
├── static/uploads/       # Article cover images land here
└── routers/
    ├── auth.py            # /auth/register, /auth/login, /auth/forgot-password, /auth/reset-password
    ├── news.py            # /articles/...
    └── comments.py        # /articles/{id}/comments, /comments/{id}
```

## Roles & permissions

| Action                          | Guest | User | Moderator |
|----------------------------------|:---:|:---:|:---:|
| Register / Login                 | ✅  | —   | —   |
| List / read articles & comments  | ✅  | ✅  | ✅  |
| Create article or comment        | ❌  | ✅  | ✅  |
| Edit / delete **own** article or comment | ❌ | ✅ | ✅ |
| Edit / delete **anyone's** article or comment | ❌ | ❌ | ✅ |

There are exactly two roles, as required: `user` and `moderator`.
New registrations are always created as `user` — a moderator can't be
self-assigned through `/auth/register`. A default moderator account is
seeded automatically on first run (see below).

## Running it

```bash
python -m venv venv
source venv/bin/activate        # venv\Scripts\activate on Windows
pip install -r requirements.txt
python main.py                  # or: uvicorn main:app --reload
```

Open http://127.0.0.1:8000/docs for interactive Swagger docs.
The SQLite file `news.db` is created automatically on first run.

### Seeded test account

| Email | Password | Role |
|---|---|---|
| `moderator@example.com` | `moderator123` | moderator |

Register your own account via `/auth/register` to test as a regular `user`.

## Auth flow

1. **Register** — `POST /auth/register` with `{ name, email, password }`.
2. **Login** — `POST /auth/login` (form-encoded, like the OAuth2 password
   flow). In Swagger's "Authorize" popup, the field is labelled
   `username` but you should type your **email** there — that's just the
   standard OAuth2 field name, the API treats it as the email.
3. Use the returned `access_token` as a `Bearer` token on subsequent
   requests (Swagger does this for you once you click Authorize).

### Password reset (stub)

- `POST /auth/forgot-password` with `{ "email": ... }` — generates a
  reset token, stores it on the user record, and **prints it to the
  server console** (in place of actually sending an email).
- `POST /auth/reset-password` with `{ "token": ..., "new_password": ... }`
  — sets the new password if the token is valid and not expired
  (30 minute expiry).

## Endpoints

### Auth
| Method | URL | Access | Description |
|---|---|---|---|
| POST | `/auth/register` | all | Create a `user` account |
| POST | `/auth/login` | all | Get a JWT (email + password, form-encoded) |
| POST | `/auth/forgot-password` | all | Generate a reset token (logged to console) |
| POST | `/auth/reset-password` | all | Reset password using the token |

### Articles
| Method | URL | Access | Description |
|---|---|---|---|
| GET | `/articles/` | all | Paginated list (`skip`, `limit`, `category`, `q`) |
| GET | `/articles/{id}` | all | Read one article (increments `views`) |
| POST | `/articles/` | any logged-in user | Create an article |
| PATCH | `/articles/{id}` | author or moderator | Partially update |
| DELETE | `/articles/{id}` | author or moderator | Delete |
| POST | `/articles/{id}/like` | all | Increment `likes` |
| POST | `/articles/{id}/cover` | author or moderator | Upload a cover image (PNG/JPEG/WEBP) — bonus feature |

### Comments
| Method | URL | Access | Description |
|---|---|---|---|
| GET | `/articles/{id}/comments` | all | Paginated list (`skip`, `limit`) |
| POST | `/articles/{id}/comments` | any logged-in user | Add a comment |
| PUT | `/comments/{id}` | author or moderator | Edit text |
| DELETE | `/comments/{id}` | author or moderator | Delete |

### System
| Method | URL | Description |
|---|---|---|
| GET | `/health` | Liveness check |

## Bonus features implemented

- ✅ Pagination (`skip`/`limit` + `total` count) for both articles and comments.
- ✅ Cover-image upload for articles, served back from `/static/uploads/...`.

## Notes on data model

- `Article.tags` is stored as a comma-separated string in SQLite, and
  transparently converted to/from a `List[str]` at the API boundary via a
  Pydantic validator — keeps the schema simple while the API still works
  with normal JSON arrays.
- `SECRET_KEY` in `security.py` is a placeholder. Replace it with a value
  from an environment variable before deploying anywhere real.
