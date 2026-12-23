# AIStockBazar · option 2 (ARC-1)

A second, separate version of AI Stock Bazar built from the ARC-1 design: an animated robot
archivist in the hero video fetches pictures, flies out of the header as you scroll, and helps
with collections, plans and licences. It has its own frontend, backend, database and images;
nothing is shared with option 1 (the AiBazar repository).

- **frontend/**: React 19 + Vite + React Router (port 5175)
- **backend/**: Python FastAPI + SQLAlchemy (SQLite locally, Postgres in production), Pillow image
  pipeline, local disk or S3/R2 storage (port 8010)
- The original delivery is kept alongside: `AIStockBazar-Source.zip` (static source and the Blender
  project for the robot), `AIStockBazar.html` (single-file build) and `AIStockBazar.pdf`.

## Run locally

Use two terminals, from this folder.

**Backend** (http://127.0.0.1:8010, API docs at `/docs`)

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate          # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8010
```

On first start the database (`backend/data/aistockbazar2.db`) is created and seeded with ARC-1's
30 images, 7 categories, 4 collections and the mood picks, from `backend/seed_images/`.
Reset it with `python -m app.seed --reset`. Tests: `pip install -r requirements-dev.txt`, then
`python -m pytest -q`.

**Frontend** (http://localhost:5175)

```bash
cd frontend
npm install
npm run dev
```

Vite forwards `/api` and `/media` to the backend on port 8010 (change with `VITE_API_PROXY`).
Option 1 uses ports 8000 and 5174, so both versions can run at the same time.

## What talks to the backend

| Feature | API |
| --- | --- |
| Archive grid, type and category filters, Load more | `GET /api/images?q=&kind=&category=&collection=&page=` |
| Live match under the search bar | same, `page_size=1` |
| Search words | filler words ignored ("show me photos of…"), plurals match, "photos"/"illustrations" set the type |
| Surprise me, finder's first picks | `sort=random` |
| Ask ARC-1 moods (Calm, Festive, Warm, Bold) | `mood=calm` |
| Based on my saves | `GET /api/images/recommend?codes=` |
| Find similar | `GET /api/images/{code}/similar` |
| Download preview (watermarked JPEG, counted) | `GET /api/images/{code}/preview` |
| Explore menu, collections | `GET /api/categories`, `GET /api/collections` |

Saved images and download history stay in the visitor's browser (localStorage), as in the design.

## Accounts, plans and licences

Customers sign up with email and password, or Google (set `GOOGLE_CLIENT_ID`; without it the
button is hidden). Sessions are an HttpOnly cookie (30 days for customers, 7 for staff); the
database keeps only a hash of each session, and passwords use scrypt.

| Customer feature | API |
| --- | --- |
| Sign up, sign in, Google, sign out, change password | `POST /api/auth/signup`, `/login`, `/google`, `/logout`, `/password` |
| Plans on offer | `GET /api/plans` |
| Plan, credits, requests | `GET /api/account`, `POST /api/account/requests`, `DELETE /api/account/requests/{id}` |
| License an image (1 credit; licensed images re-download free) | `POST /api/account/licences`, `GET /api/account/licences/{code}/download` |

**How plans work.** A *subscription* plan gives its credits each period (month or year); unused
credits roll over for `rollover_months`, then expire. An *image pack* gives credits valid for
`validity_days`. Licensing spends the credit that expires soonest. Plans are edited in admin;
the two seeded ones are the design's Subscription (₹9,999/month, 25 downloads) and Image pack.

**Until online payment is added**, a customer clicks a plan, which files a request and shows
`PAYMENT_INSTRUCTIONS`. They pay you offline (UPI, bank transfer, invoice); an owner then opens
the request in admin and activates the plan, recording the method, amount and reference.

**Adding online payment later (e.g. Razorpay).** The pieces are in place: subscriptions have
`provider` and `provider_ref` columns, payments keep a method and the provider's payment id, and `billing.activate()` / `billing.extend()` already create
the subscription, credits and payment record. A payment integration needs a checkout endpoint that
creates the provider order, and a webhook that verifies the provider's signature and calls
`activate` (first payment) or `extend` (renewals), with `method="razorpay"`.

## Admin: team, customers and sales

The first visit to **`/admin`** asks to create the owner account (when the server has an
`ADMIN_TOKEN`, it asks for it once, to prove you run the site). After that everyone signs in with
their own email and password (or Google):

- **Owner**: Overview, Requests, Customers (activate, extend, cancel, add or remove credits, reset
  passwords, disable), Plans, Sales (payments and licences), Upload, Library, Team, Activity.
- **Contributor**: Upload and Library only.

Every admin change is written to the Activity log with who made it; entries can't be edited.
Images a customer has licensed can't be deleted (make them a draft instead).
The `X-Admin-Token` header still works and acts as an owner, for the push tool and scripts.

## Admin: uploading images

Open **`/admin`** (also "Contributors" in the footer) and sign in as an owner or contributor. Upload JPEG, PNG or WebP files in batches, set
category, type, price, tags and **ARC-1 moods**, and manage everything in the Library tab.
Drop more than 40 files and the page switches to a compact list: every file gets the batch
details and a title from its file name, and files the site already has show as "already on the site".

### Thousands of images

From any computer with Python 3.9+ (nothing to install), send a whole folder to the live site:

```bash
python tools/push_images.py PHOTOS_DIR --site https://aistockbazar2.onrender.com --category-from-folder --create-categories
python tools/push_images.py PHOTOS_DIR --site https://aistockbazar2.onrender.com --csv photos.csv   # titles, tags, moods per file
```

It asks for the admin token, skips files the site already has (so after a stop, run the same
command again), retries while a sleeping free Render service wakes, and writes every result to
`push-results-<time>.csv`. Other options: `--category`, `--tags`, `--moods`, `--kind`, `--price`,
`--draft`, `--dry-run`. CSV columns: `file,title,category,tags,description,kind,price_inr,model_released,moods`.

On the server itself, `python -m app.cli import PHOTOS_DIR --csv photos.csv` imports straight
into the database and storage. Tested with 20,000 images: listing, search, filters and
recommendations all answer in under 0.2 s.

**Keeping them:** the free Render plan wipes its disk on every deploy, so uploads only last until
the next one. Set `DATABASE_URL` (Postgres) and `STORAGE=s3` with a bucket (see `render.yaml`)
before loading the real catalogue. Storage, renditions and production settings work as in
option 1: see `backend/app/config.py`.

## The robot

`frontend/src/arc/engine.js` is ARC-1: it draws the chosen picture onto the print in the video
(per-frame tracking in `src/arc/data/`), animates the eyes and effects, and flies the robot beside
the page. React drives it through a small API (`offer`, `delight`, `fileChanged`, ...) and it calls
back to open images and the finder. The media is in `frontend/public/arc/`.

The three prints rendered into the video are seeded as `ARC-0`, `ARC-1` and `ARC-2`; keep them in
the catalogue so "View image" on the robot opens them. To re-render the robot, unzip
`AIStockBazar-Source.zip` and see `arc1/README.md` (Blender 4.3).

## Deploy

`render.yaml` is a Render Blueprint: on Render choose **New > Blueprint**, pick this repository,
and it builds the `Dockerfile` (one container: FastAPI serving the built React app) on the free
plan with a generated `ADMIN_TOKEN` (see the service's Environment tab; `/admin` asks for it once,
to create the owner account). The free plan's disk is wiped on every deploy, so the ARC-1 catalogue
is re-seeded on start, and **uploads, customer accounts, plans and licences only last with
`DATABASE_URL` (Postgres) and S3 storage set**, as described in `render.yaml`. Set that up before
real customers sign up. Optional settings: `GOOGLE_CLIENT_ID`, `PAYMENT_INSTRUCTIONS`.
