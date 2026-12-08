import json
import os
import sqlite3
from contextlib import closing, contextmanager
from pathlib import Path
from uuid import uuid4

from fastapi import HTTPException

ROOT = Path(__file__).resolve().parents[1]
DATA = Path(os.environ.get("PORTFOLIO_DATA_DIR", ROOT / ".portfolio-data"))


@contextmanager
def database():
    with closing(sqlite3.connect(DATA / "portfolio.sqlite3")) as connection:
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        with connection:
            yield connection


def initialize():
    DATA.mkdir(parents=True, exist_ok=True)
    with database() as db:
        db.executescript("""
            CREATE TABLE IF NOT EXISTS settings (name TEXT PRIMARY KEY);
            CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, content TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS assets (
                id TEXT PRIMARY KEY,
                project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                name TEXT NOT NULL,
                kind TEXT NOT NULL,
                media_type TEXT NOT NULL,
                content BLOB NOT NULL
            );
        """)
        seed = db.execute("INSERT OR IGNORE INTO settings VALUES ('seeded')")
        if seed.rowcount:
            samples = ROOT / "frontend/src/projects.json"
            for index, project in enumerate(json.loads(samples.read_text(encoding="utf-8"))):
                project["sortOrder"] = index
                project["demo"] = f"experiences/{project['id']}/index.html"
                db.execute("INSERT INTO projects VALUES (?, ?)", (project["id"], json.dumps(project)))


def get_project(db, project_id):
    row = db.execute("SELECT content FROM projects WHERE id = ?", (project_id,)).fetchone()
    if row is None:
        raise HTTPException(404, "项目不存在")
    return json.loads(row["content"])


def describe(db, project):
    assets = db.execute(
        "SELECT id, name, kind FROM assets WHERE project_id = ? ORDER BY rowid",
        (project["id"],),
    )
    files = [dict(row, url=f"/api/assets/{row['id']}") for row in assets]
    return {"hidden": False, **project, "files": files}


def save_project(db, fields, project_id=None):
    db.execute("BEGIN IMMEDIATE")
    project = get_project(db, project_id) if project_id else {"id": uuid4().hex}
    project.update(fields)
    db.execute(
        "INSERT INTO projects VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET content = excluded.content",
        (project["id"], json.dumps(project, ensure_ascii=False)),
    )
    return describe(db, project)
