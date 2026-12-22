"""Seed the database with ARC-1's archive: the 30 images, moods and collections of the design.

Run:  python -m app.seed          (adds seed data if the database is empty)
      python -m app.seed --reset  (deletes every image, category and collection first)

The first three images (ARC-0, ARC-1, ARC-2) are the prints rendered into the hero video.
Keep them, or the "View image" button on the robot's print has nothing to open.
"""
import logging
import sys
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete, func, select

from . import services
from .config import SEED_DIR
from .db import migrate, session_scope
from .models import Category, Collection, Image, Tag, collection_images

log = logging.getLogger("seed")

CATEGORIES = ["Festivals", "Travel", "Cities", "Business", "People", "Food", "Lifestyle"]

# Newest first. (file stem, title, category, search terms). The first 12 are photos, the rest illustrations.
IMAGES = [
    ("0", "Holi in full colour", "Festivals", "holi woman colourful pink festival colours people portrait joy girl spring powder"),
    ("1", "Sunrise in the Himalayas", "Travel", "mountains nature landscape snow himachal forest valley hill sunrise hills"),
    ("2", "Hawa Mahal, Jaipur", "Cities", "architecture pink palace rajasthan travel heritage city history jaipur"),
    ("3", "A studio in Bengaluru", "Business", "people work office employees meeting laptop team designer startup woman man bengaluru"),
    ("6", "Kerala backwaters", "Travel", "houseboat palm boat water trees nature landscape green tropical kerala"),
    ("5", "Lighting diyas for Diwali", "Festivals", "diya festive lights woman night sari deepavali candles people diwali"),
    ("11", "Portrait in Jodhpur", "People", "heritage culture blue rajasthan man turban red travel jodhpur"),
    ("4", "A North Indian thali", "Food", "curry dining roti lunch dinner delicious kitchen plate thali"),
    ("7", "Three smiles at home", "People", "family joint grandparents parents father mother daughter elderly couple lifestyle laughing happy home"),
    ("8", "Mumbai after dark", "Cities", "skyline night sunset travel sea link bridge bombay buildings mumbai"),
    ("9", "Cutting chai", "Food", "tea drink cafe glass hot steam street morning pouring chai"),
    ("10", "Light in the living room", "Lifestyle", "apartment real estate interiors design furniture home window living room"),
    ("a2d1", "Diwali lights", "Festivals", "diyas lamps celebration festival night candles diwali"),
    ("c364", "A new apartment", "Lifestyle", "sunlit living room house interior furniture real estate home apartment"),
    ("a7c5", "Morning chai", "Food", "tea vendor roadside cafe drink stall chai morning"),
    ("29bc", "Team review", "Business", "bengaluru people office startup meeting laptop work team"),
    ("16d5", "Houseboat in Kerala", "Travel", "backwaters nature coconut trees water houseboat kerala"),
    ("1b32", "Cooking together", "Food", "people family mother daughter kitchen home dinner thali roti cooking"),
    ("e90c", "Thali from above", "Food", "meal plate dinner lunch spices curry thali"),
    ("6d77", "Planning the launch", "Business", "founders startup people work office team planning"),
    ("c44f", "Mumbai at dusk", "Cities", "skyline sunset night city urban buildings mumbai"),
    ("3551", "Rooftop yoga", "Lifestyle", "health fitness yoga sunrise person wellness rooftop"),
    ("fda5", "Evening in Goa", "Travel", "couple beach palm sunset ocean nature people goa"),
    ("1b81", "At the clinic", "People", "doctor consulting patient healthcare elderly hospital clinic"),
    ("62ec", "Festival of lights", "Festivals", "diwali firework crowd people night"),
    ("af1d", "An evening together", "People", "family couple home sunset evening"),
    ("bc1c", "Office corridor", "Business", "interior office work corporate"),
    ("c373", "Himalayan peaks", "Travel", "mountain snow nature landscape blue hills himalayas peaks"),
    ("c93d", "Thar at sunrise", "Travel", "camel desert rajasthan dunes sand thar sunrise"),
    ("e6ec", "A colourful gathering", "Festivals", "holi family festival crowd people colourful"),
]
PHOTO_COUNT = 12

MOODS = {
    "calm": "1 6 10 16d5 c373 fda5 3551 c364",
    "festive": "5 0 a2d1 e6ec 62ec",
    "warm": "7 9 4 10 5 1b32 af1d a7c5 c93d",
    "bold": "11 2 0 8 c44f 62ec e90c",
}

# name, description, image stems (the first is the cover)
COLLECTIONS = [
    ("Festivals of India", "Holi colour, Diwali light and the crowds in between.", "5 0 62ec a2d1 e6ec"),
    ("Across India", "From Himalayan peaks to Goan beaches.", "6 2 1 8 11 c93d 16d5 fda5 c373 c44f"),
    ("At work", "Studios, teams and clinics.", "3 29bc 6d77 bc1c 1b81"),
    ("Indian flavours", "Thalis, chai and home kitchens.", "4 9 1b32 a7c5 e90c"),
]


def code_for(stem: str) -> str:
    return f"ARC-{stem}"


def slugify(name: str) -> str:
    return "-".join(name.lower().replace(",", "").split())


def seed(reset: bool = False) -> None:
    with session_scope() as db:
        if reset:
            for image in db.scalars(select(Image)):
                services.remove_files(image)
            for model in (collection_images, Image, Tag, Collection, Category):
                db.execute(delete(model))
        elif db.scalar(select(func.count()).select_from(Image)):
            return

        cats = {}
        for i, name in enumerate(CATEGORIES):
            cats[name] = Category(slug=slugify(name), name=name, sort_order=i)
            db.add(cats[name])
        db.flush()

        now = datetime.now(timezone.utc).replace(microsecond=0)
        by_stem: dict[str, Image] = {}
        for i, (stem, title, cat, terms) in enumerate(IMAGES):
            photo = i < PHOTO_COUNT
            meta = services.ImageMeta(
                title=title, category=cats[cat].slug, tags=services.clean_tags(terms.split()),
                kind="photo" if photo else "illustration", price_inr=1499 if photo else 999,
                model_released=photo, code=code_for(stem), created_at=now - timedelta(hours=i),
                moods=[m for m, stems in MOODS.items() if stem in stems.split()],
            )
            by_stem[stem] = services.create_image(db, (SEED_DIR / f"{stem}.jpg").read_bytes(), meta)

        for name, cat in cats.items():
            cat.cover_image_id = next(by_stem[s].id for s, _, c, _ in IMAGES if c == name)

        for order, (name, description, stems) in enumerate(COLLECTIONS):
            ids = [by_stem[s].id for s in stems.split()]
            col = Collection(slug=slugify(name), name=name, description=description, featured=True,
                             sort_order=order, cover_image_id=ids[0])
            db.add(col)
            db.flush()
            db.execute(collection_images.insert(), [
                # Earlier members get a later timestamp, so "newest added" keeps this order.
                {"collection_id": col.id, "image_id": image_id, "added_at": now - timedelta(seconds=k)}
                for k, image_id in enumerate(ids)
            ])

    log.info("Seeded %d images, %d categories, %d collections.", len(IMAGES), len(CATEGORIES), len(COLLECTIONS))


if __name__ == "__main__":
    migrate()
    seed(reset="--reset" in sys.argv)
