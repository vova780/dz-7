from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from database import get_db
from models import User, UserRole
from schemas import AdminUserUpdate, AdminPasswordReset, UserOut
from security import get_moderator, hash_password

router = APIRouter(prefix="/admin", tags=["Admin"])

def _get_user_or_404(user_id: int, db: Session) -> User:
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user

@router.get("/users", response_model=list[UserOut])
async def list_users(
    current_user: User = Depends(get_moderator),
    db: Session = Depends(get_db),
):
    return db.query(User).order_by(User.id.asc()).all()

@router.get("/users/{user_id}", response_model=UserOut)
async def get_user(
    user_id: int,
    current_user: User = Depends(get_moderator),
    db: Session = Depends(get_db),
):
    return _get_user_or_404(user_id, db)

@router.patch("/users/{user_id}", response_model=UserOut)
async def update_user(
    user_id: int,
    data: AdminUserUpdate,
    current_user: User = Depends(get_moderator),
    db: Session = Depends(get_db),
):
    user = _get_user_or_404(user_id, db)

    update_data = data.model_dump(exclude_unset=True)

    if "email" in update_data and update_data["email"] != user.email:
        existing = db.query(User).filter(User.email == update_data["email"]).first()
        if existing:
            raise HTTPException(status_code=400, detail="Email already in use")

    if "role" in update_data and update_data["role"] != UserRole.moderator:
        if user.id == current_user.id:
            other_mods = (
                db.query(User)
                .filter(User.role == UserRole.moderator, User.id != user.id)
                .first()
            )
            if not other_mods:
                raise HTTPException(
                    status_code=400,
                    detail="Cannot demote the only remaining moderator",
                )

    for field, value in update_data.items():
        setattr(user, field, value)

    db.commit()
    db.refresh(user)
    return user

@router.put("/users/{user_id}/password", response_model=UserOut)
async def reset_user_password(
    user_id: int,
    data: AdminPasswordReset,
    current_user: User = Depends(get_moderator),
    db: Session = Depends(get_db),
):
    user = _get_user_or_404(user_id, db)
    if len(data.new_password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")

    user.hashed_password = hash_password(data.new_password)
    user.reset_token = None
    user.reset_token_expires = None
    db.commit()
    db.refresh(user)
    return user

@router.delete("/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_user(
    user_id: int,
    current_user: User = Depends(get_moderator),
    db: Session = Depends(get_db),
):
    user = _get_user_or_404(user_id, db)

    if user.id == current_user.id:
        raise HTTPException(status_code=400, detail="You cannot delete your own account")

    if user.role == UserRole.moderator:
        other_mods = (
            db.query(User)
            .filter(User.role == UserRole.moderator, User.id != user.id)
            .first()
        )
        if not other_mods:
            raise HTTPException(
                status_code=400,
                detail="Cannot delete the only remaining moderator",
            )

    db.delete(user)
    db.commit()
    return None
