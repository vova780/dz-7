from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from database import get_db
from models import Article, Comment, User, UserRole
from schemas import CommentCreate, CommentOut, CommentUpdate, PaginatedComments
from security import get_current_user

router = APIRouter(tags=["Comments"])

def _get_article_or_404(article_id: int, db: Session) -> Article:
    article = db.get(Article, article_id)
    if not article:
        raise HTTPException(status_code=404, detail="Article not found")
    return article

def _get_comment_or_404(comment_id: int, db: Session) -> Comment:
    comment = db.get(Comment, comment_id)
    if not comment:
        raise HTTPException(status_code=404, detail="Comment not found")
    return comment

def _check_owner_or_moderator(comment: Comment, user: User) -> None:
    if user.role == UserRole.moderator:
        return
    if comment.author_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the author or a moderator can modify this comment",
        )

@router.get("/articles/{article_id}/comments", response_model=PaginatedComments)
async def get_comments(
    article_id: int,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    _get_article_or_404(article_id, db)
    query = db.query(Comment).filter(Comment.article_id == article_id)
    total = query.count()
    items = query.order_by(Comment.created_at.asc()).offset(skip).limit(limit).all()
    return PaginatedComments(total=total, skip=skip, limit=limit, items=items)

@router.post(
    "/articles/{article_id}/comments",
    response_model=CommentOut,
    status_code=status.HTTP_201_CREATED,
)
async def add_comment(
    article_id: int,
    data: CommentCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _get_article_or_404(article_id, db)
    comment = Comment(text=data.text, article_id=article_id, author_id=current_user.id)
    db.add(comment)
    db.commit()
    db.refresh(comment)
    return comment

@router.put("/comments/{comment_id}", response_model=CommentOut)
async def update_comment(
    comment_id: int,
    data: CommentUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    comment = _get_comment_or_404(comment_id, db)
    _check_owner_or_moderator(comment, current_user)
    comment.text = data.text
    db.commit()
    db.refresh(comment)
    return comment

@router.delete("/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_comment(
    comment_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    comment = _get_comment_or_404(comment_id, db)
    _check_owner_or_moderator(comment, current_user)
    db.delete(comment)
    db.commit()
    return None
