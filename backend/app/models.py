from datetime import datetime, timezone

from sqlalchemy import (
    BigInteger,
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Table,
    Text,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, foreign, mapped_column, relationship


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


image_tags = Table(
    "image_tags",
    Base.metadata,
    Column("image_id", ForeignKey("images.id", ondelete="CASCADE"), primary_key=True),
    Column("tag_id", ForeignKey("tags.id", ondelete="CASCADE"), primary_key=True),
    Index("ix_image_tags_tag", "tag_id", "image_id"),
)

collection_images = Table(
    "collection_images",
    Base.metadata,
    Column("collection_id", ForeignKey("collections.id", ondelete="CASCADE"), primary_key=True),
    Column("image_id", ForeignKey("images.id", ondelete="CASCADE"), primary_key=True),
    Column("added_at", DateTime(timezone=True), nullable=False, default=utcnow),
    Index("ix_collection_images_image", "image_id"),
)


class Category(Base):
    __tablename__ = "categories"

    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String(80), unique=True)
    name: Mapped[str] = mapped_column(String(80), unique=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    # No DB foreign key (it would be circular with images.category_id); kept tidy in code.
    cover_image_id: Mapped[int | None] = mapped_column(Integer)

    cover: Mapped["Image | None"] = relationship(
        primaryjoin=lambda: foreign(Category.cover_image_id) == Image.id, viewonly=True, lazy="selectin"
    )


class Collection(Base):
    __tablename__ = "collections"

    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String(80), unique=True)
    name: Mapped[str] = mapped_column(String(120))
    description: Mapped[str] = mapped_column(Text, default="")
    featured: Mapped[bool] = mapped_column(Boolean, default=False)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    cover_image_id: Mapped[int | None] = mapped_column(Integer)

    cover: Mapped["Image | None"] = relationship(
        primaryjoin=lambda: foreign(Collection.cover_image_id) == Image.id, viewonly=True, lazy="selectin"
    )
    images: Mapped[list["Image"]] = relationship(secondary=collection_images, viewonly=True)


class Tag(Base):
    __tablename__ = "tags"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(60), unique=True)


class Image(Base):
    __tablename__ = "images"

    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(24), unique=True)
    title: Mapped[str] = mapped_column(String(200))
    description: Mapped[str] = mapped_column(Text, default="")
    category_id: Mapped[int] = mapped_column(ForeignKey("categories.id", ondelete="RESTRICT"))
    kind: Mapped[str] = mapped_column(String(20), default="photo")  # photo | vector | illustration
    status: Mapped[str] = mapped_column(String(12), default="published")  # published | draft
    price_inr: Mapped[int] = mapped_column(Integer, default=999)
    model_released: Mapped[bool] = mapped_column(Boolean, default=False)
    # Comma-separated ARC-1 moods (calm, festive, warm, bold) used by the image finder.
    moods: Mapped[str] = mapped_column(String(80), default="")

    # File facts. The original lives in private storage; renditions in public storage.
    asset_key: Mapped[str] = mapped_column(String(40), unique=True)
    asset_version: Mapped[int] = mapped_column(Integer, default=1)  # bump to regenerate renditions
    original_ext: Mapped[str] = mapped_column(String(8))
    original_bytes: Mapped[int] = mapped_column(BigInteger)
    sha256: Mapped[str] = mapped_column(String(64), unique=True)  # stops duplicate uploads
    width: Mapped[int] = mapped_column(Integer)
    height: Mapped[int] = mapped_column(Integer)
    orientation: Mapped[str] = mapped_column(String(10))  # landscape | portrait | square
    color: Mapped[str] = mapped_column(String(7), default="#cccccc")  # average colour, for placeholders

    downloads: Mapped[int] = mapped_column(Integer, default=0)
    # Title, description, category, tags, code in one string: the full-text index reads it.
    search_text: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    category: Mapped[Category] = relationship(lazy="joined", innerjoin=True)
    tags: Mapped[list[Tag]] = relationship(secondary=image_tags, lazy="selectin", order_by=Tag.name)

    __table_args__ = (
        # Every listing filters on status and sorts by date, price or popularity.
        Index("ix_images_status_created", "status", "created_at", "id"),
        Index("ix_images_category_created", "category_id", "status", "created_at"),
        Index("ix_images_status_price", "status", "price_inr"),
        Index("ix_images_status_downloads", "status", "downloads"),
        Index("ix_images_kind", "kind"),
        Index("ix_images_orientation", "orientation"),
    )


class Subscriber(Base):
    __tablename__ = "subscribers"

    email: Mapped[str] = mapped_column(String(254), primary_key=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
