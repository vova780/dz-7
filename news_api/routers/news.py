import os
import uuid
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy.orm import Session

from database import get_db
from models import Article, User, UserRole
from schemas import ArticleCreate, ArticleOut, ArticleUpdate, PaginatedArticles
from security import get_current_user

router = APIRouter(prefix="/articles", tags=["News / Articles"])

UPLOAD_DIR = "static/uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

def _get_article_or_404(article_id: int, db: Session) -> Article:
    article = db.get(Article, article_id)
    if not article:
        raise HTTPException(status_code=404, detail="Article not found")
    return article

def _check_owner_or_moderator(article: Article, user: User) -> None:
    if user.role == UserRole.moderator:
        return
    if article.author_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the author or a moderator can modify this article",
        )

@router.get("/", response_model=PaginatedArticles)
async def get_articles(
    category: Optional[str] = None,
    q: Optional[str] = Query(None, description="Full-text search in title + content"),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    query = db.query(Article)
    if category:
        query = query.filter(Article.category.ilike(category))
    if q:
        like = f"%{q}%"
        query = query.filter((Article.title.ilike(like)) | (Article.content.ilike(like)))

    total = query.count()
    items = query.order_by(Article.created_at.desc()).offset(skip).limit(limit).all()
    return PaginatedArticles(total=total, skip=skip, limit=limit, items=items)

@router.get("/{article_id}", response_model=ArticleOut)
async def get_article(article_id: int, db: Session = Depends(get_db)):
    article = _get_article_or_404(article_id, db)
    article.views += 1
    db.commit()
    db.refresh(article)
    return article

@router.post("/", response_model=ArticleOut, status_code=status.HTTP_201_CREATED)
async def create_article(
    data: ArticleCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    article = Article(
        title=data.title,
        content=data.content,
        category=data.category,
        tags=",".join(data.tags),
        author_id=current_user.id,
    )
    db.add(article)
    db.commit()
    db.refresh(article)
    return article

@router.patch("/{article_id}", response_model=ArticleOut)
async def update_article(
    article_id: int,
    data: ArticleUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    article = _get_article_or_404(article_id, db)
    _check_owner_or_moderator(article, current_user)

    update_data = data.model_dump(exclude_unset=True)
    if "tags" in update_data and update_data["tags"] is not None:
        update_data["tags"] = ",".join(update_data["tags"])
    for field, value in update_data.items():
        setattr(article, field, value)
    article.updated_at = datetime.utcnow()

    db.commit()
    db.refresh(article)
    return article

@router.delete("/{article_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_article(
    article_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    article = _get_article_or_404(article_id, db)
    _check_owner_or_moderator(article, current_user)
    db.delete(article)
    db.commit()
    return None

@router.post("/{article_id}/like", response_model=ArticleOut)
async def like_article(article_id: int, db: Session = Depends(get_db)):
    
    article = _get_article_or_404(article_id, db)
    article.likes += 1
    db.commit()
    db.refresh(article)
    return article

@router.post("/{article_id}/cover", response_model=ArticleOut)
async def upload_cover(
    article_id: int,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    
    article = _get_article_or_404(article_id, db)
    _check_owner_or_moderator(article, current_user)

    if file.content_type not in ("image/png", "image/jpeg", "image/webp"):
        raise HTTPException(status_code=400, detail="Only PNG, JPEG, or WEBP images are allowed")

    ext = os.path.splitext(file.filename or "")[1] or ".jpg"
    filename = f"{uuid.uuid4().hex}{ext}"
    path = os.path.join(UPLOAD_DIR, filename)
    with open(path, "wb") as f:
        f.write(await file.read())

    article.cover_image = f"/{path}"
    db.commit()
    db.refresh(article)
    return article
