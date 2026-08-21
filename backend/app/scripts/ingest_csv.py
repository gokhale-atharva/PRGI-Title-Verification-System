"""One-time ingestion: load PRGI_Registered_Titles.csv, normalize/canonicalize
every row, compute phonetic codes, batch-compute LaBSE embeddings, and bulk
load into the `titles` table. Run with:

    .venv/Scripts/python.exe -m app.scripts.ingest_csv
"""

import csv
import sys
import time
from datetime import datetime
from pathlib import Path

from sqlalchemy import text

from app.db import Base, SessionLocal, engine
from app.models import Title
from app.services.embeddings import embed_titles
from app.services.normalize import canonicalize_language, canonicalize_periodicity, normalize_title
from app.services.phonetic import metaphone_code, soundex_code

CSV_PATH = Path(__file__).resolve().parent.parent.parent.parent / "PRGI_Registered_Titles.csv"
DB_INSERT_CHUNK_SIZE = 5000
EMBEDDING_BATCH_SIZE = 128


_DATE_FORMATS = ("%d-%m-%Y", "%d/%m/%Y")


def parse_date(raw: str):
    raw = raw.strip()
    if not raw:
        return None
    for fmt in _DATE_FORMATS:
        try:
            return datetime.strptime(raw, fmt).date()
        except ValueError:
            continue
    return None


def load_rows(csv_path: Path) -> list[dict]:
    rows = []
    with open(csv_path, encoding="utf-8-sig") as f:
        reader = csv.DictReader(f)
        for row in reader:
            title = row["Title"].strip()
            if not title:
                continue
            normalized = normalize_title(title)
            rows.append(
                {
                    "title": title,
                    "normalized_title": normalized,
                    "soundex_code": soundex_code(normalized),
                    "metaphone_code": metaphone_code(normalized),
                    "language": canonicalize_language(row.get("Language")),
                    "periodicity": canonicalize_periodicity(row.get("Periodicity")),
                    "publisher": row.get("Publisher", "").strip() or None,
                    "owner": row.get("Owner", "").strip() or None,
                    "publication_state": row.get("Publication State", "").strip() or None,
                    "publication_district": row.get("Publication District", "").strip() or None,
                    "registration_number": row.get("Registration Number", "").strip() or None,
                    "registration_date": parse_date(row.get("Registration Date", "")),
                    # The CSV's own "Status" column (blank vs "Ceased") tracks whether the
                    # periodical is still publishing -- it's intentionally not read here. A ceased
                    # title is still a real historical registration, and a new submission too
                    # similar to one is treated as a hard match, same as an active title.
                    "status": "registered",
                }
            )
    return rows


def main():
    print(f"Reading {CSV_PATH} ...")
    rows = load_rows(CSV_PATH)
    print(f"Loaded {len(rows)} rows from CSV")

    import os
    ingest_limit = os.environ.get("PRGI_INGEST_LIMIT")
    if ingest_limit:
        try:
            limit = int(ingest_limit)
            rows = rows[:limit]
            print(f"PRGI_INGEST_LIMIT is set. Limiting ingestion to first {limit} rows for quick setup.")
        except ValueError:
            pass

    print("Ensuring database extensions exist ...")
    with engine.connect() as conn:
        for ext in ["vector", "pg_trgm"]:
            try:
                conn.execution_options(isolation_level="AUTOCOMMIT").execute(
                    text(f"CREATE EXTENSION IF NOT EXISTS {ext}")
                )
            except Exception as e:
                print(f"Extension '{ext}' check skipped/failed: {e}")

    print("Ensuring tables exist ...")
    Base.metadata.create_all(engine)

    print(f"Computing LaBSE embeddings for {len(rows)} titles (this takes a few minutes) ...")
    t0 = time.time()
    titles_text = [r["title"] for r in rows]
    embeddings = embed_titles(titles_text, batch_size=EMBEDDING_BATCH_SIZE)
    print(f"Embeddings computed in {time.time() - t0:.1f}s")

    for row, vec in zip(rows, embeddings):
        row["embedding"] = vec

    print(f"Bulk inserting {len(rows)} rows in chunks of {DB_INSERT_CHUNK_SIZE} ...")
    with engine.begin() as conn:
        conn.execute(text("TRUNCATE TABLE titles RESTART IDENTITY"))
        for i in range(0, len(rows), DB_INSERT_CHUNK_SIZE):
            chunk = rows[i : i + DB_INSERT_CHUNK_SIZE]
            conn.execute(Title.__table__.insert(), chunk)
            print(f"  inserted {min(i + DB_INSERT_CHUNK_SIZE, len(rows))}/{len(rows)}")

    print("Creating HNSW vector index (cosine) ...")
    with engine.begin() as conn:
        conn.execute(
            text(
                "CREATE INDEX IF NOT EXISTS ix_titles_embedding_hnsw "
                "ON titles USING hnsw (embedding vector_cosine_ops)"
            )
        )

    with SessionLocal() as db:
        count = db.query(Title).count()
    print(f"Done. Row count in DB: {count}")
    if count != len(rows):
        print("WARNING: row count mismatch!", file=sys.stderr)


if __name__ == "__main__":
    main()
