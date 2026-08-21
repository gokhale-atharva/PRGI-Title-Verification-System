# PRGI Title Verification System

Automated verification of new periodical title submissions against the Press Registrar General of
India (PRGI) database — SIH problem statement PSS06. Checks a submitted title for phonetic/spelling
similarity, disallowed words, disallowed prefix/suffix additions, title-combination tricks,
cross-language semantic matches, and periodicity-modifier tricks against ~133,000 registered titles,
and returns a verification probability with a clear accept/reject reason.

## Architecture

```
sih/
  PRGI_Registered_Titles.csv   raw PRGI dataset (132,781 rows; includes titles no longer
                                publishing, marked "Ceased" in the source data -- treated the
                                same as active titles for verification, see below)
  PRGI_Registered_Titles_legacy_82k.csv   earlier, smaller extract (82,272 rows, active only);
                                kept for reference, not used by ingest_csv.py
  docker-compose.yml           Postgres 16 + pgvector
  backend/                     FastAPI app
    app/
      main.py                  app entrypoint, CORS, router mounting
      config.py                settings (DB URL, model name, thresholds, scoring weights, JWT)
      db.py, models.py         SQLAlchemy engine/session, User + Title models
      schemas.py                Pydantic request/response models
      rules/                   disallowed_words.json, prefix_suffix.json, periodicity_terms.json
      services/
        auth.py                  password hashing (bcrypt), JWT issue/verify, get_current_user
        normalize.py            text + language/periodicity normalization
        phonetic.py              Soundex / Metaphone codes + similarity
        lexical_similarity.py    edit distance + token overlap
        embeddings.py            LaBSE multilingual sentence embeddings
        candidate_retrieval.py   trigram + phonetic + vector ANN candidate shortlist
        rules_engine.py          disallowed word / prefix-suffix / combination / periodicity checks
        matcher.py               orchestrates retrieval + scoring + rules -> verdict
      routers/
        auth.py                  POST /auth/signup, /auth/login, GET+PATCH /auth/me
        verify.py                POST /verify-title (requires auth)
        titles.py                GET /titles/mine, GET /titles/search, GET /titles/pending
                                   (admin), POST /titles/{id}/approve|reject (admin)
        locations.py             GET /locations/districts?state=X (real values from the loaded data)
      scripts/
        ingest_csv.py            one-time: load, normalize, embed, bulk load CSV into Postgres
  frontend/                    Vite + React + TypeScript
    src/
      context/AuthContext.tsx   current user + JWT (localStorage), login/signup/logout
      components/NavBar.tsx, ProtectedRoute.tsx (supports adminOnly), ThemeToggle.tsx
      pages/Login.tsx, Signup.tsx, Profile.tsx, MyApplications.tsx, Dashboard.tsx
      pages/Admin.tsx            admin-only: review + approve/reject pending titles
      pages/SubmitTitle.tsx      submission form (prefilled from profile)
      pages/Results.tsx          probability gauge, matched titles, per-signal scores, resubmit
      api/client.ts              backend API client (attaches JWT, handles 401)
```

### How a submission is verified

1. **Normalize** the title (lowercase, strip punctuation, canonicalize language/periodicity).
2. **Rules engine** (deterministic, hard reject regardless of score):
   - Disallowed word present anywhere in the title.
   - Title = concatenation of two existing titles ("Hindustan" + "Sakshi" -> "Hindustan Sakshi").
   - Title = an existing title plus/minus a periodicity word only ("Jagjit Poultry Gazette" -> "Daily Jagjit Poultry Gazette").
   - Title = an existing title plus/minus a disallowed prefix/suffix word ("Sakshi" -> "The Sakshi").
3. **Candidate retrieval**: merges trigram similarity, phonetic code match, and embedding nearest-neighbor search into a shortlist (~80 titles) so scoring never runs against the full 133k-row table.
4. **Per-candidate scoring**: weighted combination of phonetic (Soundex/Metaphone), edit distance (rapidfuzz), token overlap (Jaccard), and semantic similarity (LaBSE embedding cosine).
5. **Verdict**: `probability = 100% - max_similarity%`. Below the configured threshold, or any rule violation, → rejected.
6. **Pending tracking**: accepted submissions are stored with `status = pending` and immediately block similar submissions from other users. An admin then reviews it (see below) — `registered` keeps blocking future submissions; `rejected` stops blocking them, same as if it had never been submitted.

**Ceased titles still block reuse.** The source CSV's own `Status` column (blank = active, `Ceased` = no longer
publishing) is intentionally not read during ingestion — every CSV row is loaded as `status = registered`
regardless. A submission that's too close to a defunct periodical's old title is rejected the same way it
would be against a currently-publishing one, on the theory that a title once registered with PRGI stays a
real record either way. To change this later (e.g. let ceased titles through as informational-only
matches), the place to start is `ingest_csv.py`'s `load_rows()` — it would need to read the CSV's `Status`
column into a new distinct `Title.status` value, and `candidate_retrieval.py`'s status whitelist and the
rules engine would need to treat that value as non-blocking.

## Admin review

Pending titles don't self-promote to `registered` — an admin has to decide. `GET /titles/pending`
(admin-only) lists every pending title across all users with the submitter's email; `POST
/titles/{id}/approve` and `POST /titles/{id}/reject` (both admin-only) record the decision. The
frontend's `/admin` page (nav link only visible to admins) is a straightforward review table wired to
these three endpoints.

**There's no self-service way to become an admin** — no signup checkbox, no API for it — by design: if
granting yourself admin access were possible from within the app, the access boundary would be
meaningless. The only way is a direct DB update:
```bash
docker exec sih-db-1 psql -U prgi -d prgi_titles -c "UPDATE users SET is_admin = true WHERE email = 'you@example.com';"
```

## User accounts

`POST /verify-title` requires a logged-in user (`Authorization: Bearer <token>`). Sign up via
`POST /auth/signup` with email, password, full name, organization/publisher, phone, and a default
publication state/district — these auto-fill the Owner/Publisher/State/District fields on future
submissions (still editable per-submission). Every submission is tagged with `user_id`, and
`GET /titles/mine` returns the logged-in user's own submission history/status (the frontend's "My
Applications" page).

Passwords are hashed with bcrypt; sessions are JWTs. The signing secret is a dev-only default cached
in `backend/.jwt_dev_secret` (gitignored) so it survives backend restarts — **set `PRGI_JWT_SECRET` in
a real `.env` before deploying anywhere reachable by others**, otherwise anyone can forge login tokens.
The frontend stores the JWT in `localStorage`, not an httpOnly cookie — simplest for a separate-origin
SPA + API during a hackathon build, but it does mean an XSS bug could exfiltrate the token. Acceptable
for this project's scope, worth revisiting before any real deployment.

**Password requirements** (enforced both client-side, in `Signup.tsx`'s live strength meter, and
server-side, in `UserSignup`'s `field_validator` in `schemas.py` — never trust client-only validation):
8+ characters, an uppercase letter, a lowercase letter, a digit, and a special character. All other
signup fields besides email/password are optional, both functionally and visually (marked with an
"Optional" tag in the form).

**Email verification is dev-mode only**: signup generates a 6-digit code (15-minute expiry) and returns
it directly in the API response as `dev_verification_code` instead of emailing it — no real
email-sending service is configured. The frontend surfaces it immediately in a clearly-labeled "dev
mode, no real email sent" note, and a non-blocking banner (`EmailVerificationBanner.tsx`) lets the user
enter it via `POST /auth/verify-email`, or grab a fresh one via `POST /auth/resend-verification`.
Verification is **not** required to use the app — it's a reminder, not a gate. To wire up real email
delivery later, replace the "return the code in the response" step in `routers/auth.py`'s `signup`/
`resend_verification` with an actual send call; the rest of the flow (storage, expiry, verify endpoint)
doesn't need to change.

**Forgot password is the same dev-mode pattern**: `POST /auth/forgot-password` (email only) generates a
6-digit code (15-minute expiry, separate from the email-verification code) and returns it as
`dev_reset_code` — again, no real email is sent. The response `detail` message and shape are identical
whether or not the email is registered (the code is simply omitted if it isn't), so the endpoint can't
be used to enumerate which emails have accounts. `POST /auth/reset-password` (email + code +
new_password, same strength rules as signup) verifies the code and expiry, sets the new password, and
logs the user in directly (returns a `Token`, same as signup/login). The frontend's `/forgot-password`
page (linked from `Login.tsx`) walks through both steps, showing the dev code the same way the signup
flow does. To wire up real email delivery, this shares the exact same swap-in point as email
verification above.

## Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (for Postgres + pgvector)
- Python 3.11+
- Node.js 18+

## First-time setup

```bash
cd sih

# 1. Start the database
docker compose up -d
docker exec sih-db-1 psql -U prgi -d prgi_titles -c "CREATE EXTENSION IF NOT EXISTS vector; CREATE EXTENSION IF NOT EXISTS pg_trgm;"

# 2. Backend: create venv, install deps
cd backend
python -m venv .venv
.venv/Scripts/python.exe -m pip install -r requirements.txt

# 3. Load the dataset (creates tables, computes embeddings, bulk loads ~133k rows — takes ~20 min)
.venv/Scripts/python.exe -m app.scripts.ingest_csv

# 4. Frontend: install deps
cd ../frontend
npm install
```

The embedding model (LaBSE, ~1.8GB) downloads automatically on first run and is cached locally
afterwards.

## Running it

Each of these runs in its own terminal and needs to stay open.

**1. Database** (skip if already running — check with `docker compose ps`)
```bash
cd sih
docker compose up -d
```

**2. Backend**
```bash
cd sih/backend
.venv/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload --reload-dir app
```
`--reload-dir app` matters: without it, `--reload` also watches `.venv/` and can crash or silently miss
edits on some setups. If a change doesn't seem to take effect, kill the process (check
`Get-NetTCPConnection -LocalPort 8000` for the PID) and restart rather than trusting the reload.

Verify: `curl http://127.0.0.1:8000/health` → `{"status":"ok"}`. API docs (Swagger): http://localhost:8000/docs

**3. Frontend**
```bash
cd sih/frontend
npm run dev
```
Open http://localhost:5173

If the page throws `Invalid hook call` / `useNavigate() may be used only in the context of a <Router>`
in the console, Vite's dependency pre-bundle got corrupted (visible as two different
`react-dom_client.js?v=...` hashes loaded at once in the Network tab) — usually after installing a new
package mid-session. Fix: stop the dev server, delete `frontend/node_modules/.vite`, restart.

### Stopping

Ctrl+C the backend and frontend terminals, then:
```bash
docker compose down          # stops the DB, keeps the loaded data
docker compose down -v       # stops the DB and WIPES the loaded data (re-run ingest_csv.py after)
```

## Re-running ingestion

Only needed if you wipe the Docker volume (`docker compose down -v`) or replace the CSV. The script
truncates and reloads the `titles` table:
```bash
cd sih/backend
.venv/Scripts/python.exe -m app.scripts.ingest_csv
```

## Configuration

Scoring weights, the shortlist size, and the rejection probability threshold live in
[`backend/app/config.py`](backend/app/config.py) and can be overridden via a `.env` file in
`backend/` (prefix `PRGI_`, e.g. `PRGI_VERIFICATION_PROBABILITY_REJECT_THRESHOLD=60`).

## Known placeholders

- `backend/app/rules/disallowed_words.json` and `prefix_suffix.json` are seeded from the problem
  statement's own examples plus real word-frequency data from the dataset — swap in the official
  PRGI guideline lists if/when available.
- The admin review workflow (approve/reject) is a bare-bones stand-in for whatever registrar process
  is actually needed in production — see [Admin review](#admin-review) above.
- JWT auth is dev-grade: see the [User accounts](#user-accounts) section above for the secret-storage
  and localStorage trade-offs to revisit before any real deployment.
- Email verification is dev-mode only (code returned in the API response, not emailed) — see the
  [User accounts](#user-accounts) section for how to wire up a real provider later.

## Upgrading an existing local DB (not a fresh clone)

`Base.metadata.create_all()` only creates tables that don't exist yet — it won't add new columns to
already-existing tables. If you set this project up before a given feature landed and still have that
data loaded, run the matching migration once after pulling the update instead of re-ingesting:
```bash
# user accounts (adds titles.user_id)
docker exec sih-db-1 psql -U prgi -d prgi_titles -c "ALTER TABLE titles ADD COLUMN user_id INTEGER REFERENCES users(id);"
docker exec sih-db-1 psql -U prgi -d prgi_titles -c "CREATE INDEX IF NOT EXISTS ix_titles_user_id ON titles(user_id);"

# email verification (adds columns to users)
docker exec sih-db-1 psql -U prgi -d prgi_titles -c "ALTER TABLE users ADD COLUMN IF NOT EXISTS is_email_verified BOOLEAN NOT NULL DEFAULT false;"
docker exec sih-db-1 psql -U prgi -d prgi_titles -c "ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verification_code VARCHAR;"
docker exec sih-db-1 psql -U prgi -d prgi_titles -c "ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verification_code_expires_at TIMESTAMPTZ;"

# admin review (adds column to users)
docker exec sih-db-1 psql -U prgi -d prgi_titles -c "ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT false;"

# forgot password (adds columns to users)
docker exec sih-db-1 psql -U prgi -d prgi_titles -c "ALTER TABLE users ADD COLUMN IF NOT EXISTS password_reset_code VARCHAR;"
docker exec sih-db-1 psql -U prgi -d prgi_titles -c "ALTER TABLE users ADD COLUMN IF NOT EXISTS password_reset_code_expires_at TIMESTAMPTZ;"
```
A fresh clone following "First-time setup" above doesn't need any of this — `ingest_csv.py` and
`Base.metadata.create_all()` create both tables with every current column already included.
