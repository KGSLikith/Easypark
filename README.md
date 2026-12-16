# EasyPark — MongoDB edition

A runnable MVP for discovering owner-managed parking, reserving slots, owner operations,
admin verification, and QR booking verification.

## Stack (free/open source)
- React + Vite + Leaflet (OpenStreetMap tiles)
- Python + FastAPI + Motor (async MongoDB driver)
- MongoDB Community Server locally, or MongoDB Atlas free tier (availability/limits can change)
- JWT authentication, passlib password hashing, QR code generation
- Docker Compose for local MongoDB; Render/Railway/Fly.io free tiers are not guaranteed and may change.
  Deploy frontend to Cloudflare Pages or Vercel free tier; backend to a free-tier host that supports Python;
  database to MongoDB Atlas. Check current provider limits before deployment.

## Important MVP notes
- Payment is deliberately simulated. No real card/payment data is collected.
- Only owner-registered, admin-approved facilities are reservable. Public OSM POIs are informational;
  OSM data does not provide trustworthy live slot availability.
- Reservations use an atomic slot-document update to prevent two overlapping bookings for the same slot.
- This is an educational MVP, not a production-certified parking/payment system.

## Run locally
1. Install Node.js 20+, Python 3.11+, and Docker Desktop (or MongoDB Community Server).
2. Copy `backend/.env.example` to `backend/.env`; change `JWT_SECRET`.
3. Start MongoDB: `docker compose up -d mongodb`
4. Backend:
   ```bash
   cd backend
   python -m venv .venv
   # Windows: .venv\Scripts\activate
   # macOS/Linux: source .venv/bin/activate
   pip install -r requirements.txt
   uvicorn app.main:app --reload
   ```
5. Frontend (new terminal):
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
6. Open http://localhost:5173. API docs: http://localhost:8000/docs

## Seed admin
Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in backend/.env. On first startup the app creates this
admin if the email does not already exist. Never use the sample password in a deployed environment.

## Roles
- `user`: discover and book
- `owner`: create facilities, add slots, manage own facilities and view bookings
- `admin`: approve/reject facilities and view platform data

## Deploy outline
- MongoDB Atlas: create a free cluster, database user, and IP access rule. Use the SRV URI as
  `MONGODB_URL`; restrict network access as tightly as your host permits.
- Backend: deploy `backend/` as a Python web service; install `requirements.txt`; start command:
  `uvicorn app.main:app --host 0.0.0.0 --port $PORT`. Configure `MONGODB_URL`, `MONGODB_DB`,
  `JWT_SECRET`, `FRONTEND_ORIGIN`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`.
- Frontend: set `VITE_API_URL` to the deployed backend URL plus `/api`; build with `npm run build`;
  publish `frontend/dist`. Configure SPA fallback to `index.html`.
- Update CORS `FRONTEND_ORIGIN` to the exact frontend origin. Use HTTPS. Do not commit `.env`.
- Free hosting quotas, sleep policies, and availability can change; verify current terms before relying on them.

## API overview
- `POST /api/auth/register`, `POST /api/auth/login`
- `GET /api/parking/nearby?lat=...&lng=...&radius_km=...`
- `POST /api/parking` (owner), `POST /api/parking/{id}/slots` (owner)
- `GET /api/parking/mine` (owner)
- `POST /api/bookings` (user), `GET /api/bookings/mine`
- `GET /api/owner/bookings` (owner)
- `POST /api/bookings/{id}/verify` (owner; QR token)
- `GET /api/admin/parking/pending`, `POST /api/admin/parking/{id}/decision`
