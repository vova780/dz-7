from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session

from database import Base, engine, SessionLocal
from models import User, UserRole
from routers import auth, news, comments, admin
from security import hash_password

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Mini-Blog News API",
    version="1.0.0",
    description=(
        "RESTful API for a news-publishing mini-blog.\n\n"
        "**Auth:** JWT Bearer tokens, login by email + password.\n\n"
        "**Roles:** `user` and `moderator`. Any logged-in user can publish "
        "articles/comments; only the author or a moderator can edit/delete "
        "them.\n\n"
        "**Try it:** click *Authorize* and log in with the seeded moderator "
        "account below, or register your own user account first.\n\n"
        "- `moderator@example.com` / `moderator123` (role: moderator)\n\n"
        "Note: in the Authorize form, type your **email** into the field "
        "labelled \"username\" — that's just OAuth2's standard field name."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/static", StaticFiles(directory="static"), name="static")

app.include_router(auth.router)
app.include_router(news.router)
app.include_router(comments.router)
app.include_router(admin.router)

@app.on_event("startup")
async def seed_default_moderator():
    
    db: Session = SessionLocal()
    try:
        has_moderator = db.query(User).filter(User.role == UserRole.moderator).first()
        if not has_moderator:
            mod = User(
                name="Default Moderator",
                email="moderator@example.com",
                hashed_password=hash_password("moderator123"),
                role=UserRole.moderator,
            )
            db.add(mod)
            db.commit()
            print("[SEED] Created default moderator: moderator@example.com / moderator123")
    finally:
        db.close()

@app.get("/health", tags=["System"])
async def health_check():
    return {"status": "ok"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
