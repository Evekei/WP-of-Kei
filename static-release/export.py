import json
import os
import shutil
import subprocess
import sys
from io import BytesIO
from pathlib import Path, PurePosixPath
from tempfile import TemporaryDirectory
from urllib.parse import quote, urlsplit
from zipfile import ZipFile

RELEASE = Path(__file__).resolve().parent
ROOT = RELEASE.parent
FRONTEND = ROOT / "frontend"
sys.path.insert(0, str(ROOT))

from backend.public_assets import PUBLIC_KINDS, asset_path
from backend.storage import DATA, database

FIELDS = ("id", "title", "description", "descriptionFormat", "sortOrder", "featuredOrder")
LOCAL_ONLY_PROJECT_IDS = {"subway", "spacexpress"}
MAX_FILE_SIZE = 25 * 1024 * 1024


def relative_path(value):
    path = PurePosixPath(value)
    if not path.parts or path.is_absolute() or ".." in path.parts or any(c in value for c in "\\:\0"):
        raise ValueError(f"无效的静态路径：{value}")
    return Path(*path.parts)


def write_asset(target, content):
    target.parent.mkdir(parents=True, exist_ok=True)
    with target.open("xb") as file:
        file.write(content)


def read_asset(asset):
    if asset["content"] or asset["kind"] not in PUBLIC_KINDS:
        return asset["content"]
    return asset_path(asset["project_id"], asset["kind"], asset["id"], asset["name"]).read_bytes()


def export_trial(public, project, asset):
    directory = relative_path("trials/" + asset["id"])
    content = read_asset(asset)
    extension = Path(asset["name"]).suffix.lower()
    if extension in {".html", ".htm"}:
        entry = Path("index" + extension)
        write_asset(public / directory / entry, content)
    else:
        with ZipFile(BytesIO(content)) as archive:
            for member in archive.infolist():
                path = relative_path(member.filename)
                if member.is_dir():
                    continue
                if member.file_size > MAX_FILE_SIZE:
                    raise ValueError(f"试用单文件超过 Pages 大小限制：{member.filename}")
                write_asset(public / directory / path, archive.read(member))
        entry = relative_path(project.get("demoEntry") or "index.html")
        if entry.suffix.lower() not in {".html", ".htm"} or not (public / directory / entry).is_file():
            raise ValueError(f"找不到试用 HTML 入口：{project['title']} / {entry}")
    return quote((directory / entry).as_posix())


def export_projects(public, examples):
    if not (DATA / "portfolio.sqlite3").is_file():
        raise FileNotFoundError(f"找不到当前作品数据库：{DATA}")
    projects = []
    with database() as db:
        db.execute("BEGIN")
        for row in db.execute("SELECT id, content FROM projects"):
            project = json.loads(row["content"])
            if row["id"] in LOCAL_ONLY_PROJECT_IDS or project.get("hidden", False):
                continue
            exported = {field: project[field] for field in FIELDS if field in project}
            assets = list(db.execute("SELECT * FROM assets WHERE project_id = ? ORDER BY rowid", (row["id"],)))
            exported["files"] = []
            for asset in assets:
                if asset["kind"] == "demo":
                    exported["trial"] = export_trial(public, project, asset)
                    continue
                if asset["kind"] not in {"cover", "photo", "attachment"}:
                    continue
                name = asset["name"].replace("\\", "/").rsplit("/", 1)[-1]
                path = relative_path(f"media/{asset['id']}/{name}")
                write_asset(public / path, read_asset(asset))
                exported["files"].append({
                    "id": asset["id"], "kind": asset["kind"], "name": name,
                    "url": "./" + quote(path.as_posix()),
                })
            for field in ("cover", "demo"):
                if not project.get(field) or (field == "cover" and any(a["kind"] == "cover" for a in assets)):
                    continue
                path = relative_path(project[field])
                if path.parts[0] == "experiences":
                    demo_dir = Path(*path.parts[:2])
                    shutil.copytree(examples / demo_dir, public / demo_dir, dirs_exist_ok=True)
                elif not (public / path).is_file():
                    (public / path).parent.mkdir(parents=True, exist_ok=True)
                    shutil.copyfile(FRONTEND / "public" / path, public / path)
                if not (public / path).is_file():
                    raise FileNotFoundError(path)
                exported[field] = quote(path.as_posix())
            url = project.get("runUrl", "")
            parsed = urlsplit(url)
            if parsed.scheme in {"http", "https"} and parsed.hostname:
                exported["runUrl"] = url
            projects.append(exported)
    (public / "projects.json").write_text(json.dumps(projects, ensure_ascii=False, indent=2), encoding="utf-8")
    return len(projects)


def main():
    with TemporaryDirectory(prefix=".export-", dir=RELEASE) as temporary:
        work = Path(temporary)
        examples = work / "examples"
        public = work / "public"
        output = work / "site"
        subprocess.run(["node", FRONTEND / "scripts/stage-examples.mjs", examples / "experiences"], check=True)
        shutil.copytree(FRONTEND / "public/fonts", public / "fonts")
        count = export_projects(public, examples)
        subprocess.run([
            "node", FRONTEND / "node_modules/vite/bin/vite.js", "build",
            "--config", RELEASE / "vite.config.mjs", "--outDir", output,
        ], cwd=FRONTEND, env={**os.environ, "PORTFOLIO_RELEASE_ASSETS": str(public)}, check=True)
        for file in output.rglob("*"):
            if file.is_file() and file.stat().st_size > MAX_FILE_SIZE:
                raise ValueError(f"发布单文件超过 Pages 大小限制：{file.relative_to(output)}")
        site = RELEASE / "site"
        backup = work / "previous"
        if site.exists():
            site.rename(backup)
        try:
            output.rename(site)
        except OSError:
            if backup.exists():
                backup.rename(site)
            raise
    print(f"已导出 {count} 个作品：{site}")


if __name__ == "__main__":
    main()
