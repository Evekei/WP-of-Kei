import json
from contextlib import asynccontextmanager
from io import BytesIO
from pathlib import Path, PurePosixPath
from typing import Literal
from urllib.parse import quote, urlsplit
from uuid import uuid4
from zipfile import is_zipfile

from fastapi import FastAPI, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse, JSONResponse, Response
from pydantic import BaseModel, Field, HttpUrl, field_validator, model_validator
from starlette.middleware.trustedhost import TrustedHostMiddleware

from .launcher import get_status, start, web_port
from .public_assets import MAX_UPLOAD, PUBLIC_KINDS, asset_path, store_asset
from .storage import ROOT, database, describe, get_project, initialize, save_project
from .trials import router as trial_router

DIST = ROOT / "frontend/dist"
IMAGE_TYPES = {
    ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png",
    ".webp": "image/webp", ".gif": "image/gif", ".avif": "image/avif",
}


class ProjectFields(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    description: str = Field(default="", max_length=150000)
    descriptionFormat: Literal["plain", "formatted", "rich"] = "plain"
    folder: str = ""
    launchKind: Literal["none", "exe", "script", "compose"] = "none"
    entry: str = ""
    openUrl: str = ""
    runUrl: str = ""
    demoEntry: str = ""
    sortOrder: int = Field(default=0, ge=0)
    featuredOrder: int = Field(default=0, ge=0)
    hidden: bool = False

    @field_validator("title", "folder", "entry", "openUrl", "runUrl", "demoEntry", mode="before")
    @classmethod
    def trim(cls, value):
        return value.strip() if isinstance(value, str) else value

    @field_validator("runUrl")
    @classmethod
    def validate_run_url(cls, value):
        if not value:
            return value
        try:
            url = HttpUrl(value)
            if url.username is None and url.password is None:
                return str(url)
        except ValueError:
            pass
        raise ValueError("运行链接须为完整的 HTTP 或 HTTPS 地址")

    @model_validator(mode="after")
    def validate_launch(self):
        if self.launchKind != "none" and not self.folder:
            raise ValueError("请选择项目文件夹")
        if self.launchKind in {"exe", "script"} and (not self.entry or Path(self.entry).anchor):
            raise ValueError("请填写项目文件夹内的相对启动路径")
        demo_entry = PurePosixPath(self.demoEntry)
        if self.demoEntry and (demo_entry.is_absolute() or ".." in demo_entry.parts
                               or any(char in self.demoEntry for char in "\\:?#")
                               or demo_entry.suffix.lower() not in {".html", ".htm"}):
            raise ValueError("公开试用入口须为成品内 HTML 文件的相对路径")
        web_port(self.openUrl)
        return self


@asynccontextmanager
async def lifespan(app):
    initialize()
    yield


app = FastAPI(lifespan=lifespan)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1"])
app.include_router(trial_router)


@app.middleware("http")
async def local_actions(request: Request, call_next):
    if request.method in {"POST", "PUT", "DELETE"}:
        origin = request.headers.get("origin")
        same_origin = not origin or (
            urlsplit(origin).scheme == "http" and urlsplit(origin).netloc == request.headers.get("host")
        )
        if not same_origin or request.headers.get("x-portfolio-local") != "1":
            return JSONResponse({"detail": "请从本地作品集发起操作"}, status_code=403)
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@app.get("/api/projects")
def list_projects():
    with database() as db:
        return [describe(db, get_project(db, row["id"])) for row in db.execute("SELECT id FROM projects")]


@app.post("/api/projects", status_code=201)
def create_project(fields: ProjectFields):
    with database() as db:
        return save_project(db, fields.model_dump())


@app.put("/api/projects/{project_id}")
def edit_project(project_id: str, fields: ProjectFields):
    with database() as db:
        return save_project(db, fields.model_dump(), project_id)


@app.delete("/api/projects/{project_id}", status_code=204)
def delete_project(project_id: str):
    with database() as db:
        get_project(db, project_id)
        db.execute("DELETE FROM projects WHERE id = ?", (project_id,))


@app.post("/api/projects/{project_id}/files/{kind}", status_code=201)
def upload(project_id: str, kind: Literal["cover", "photo", "attachment", "demo"],
           file: UploadFile, replaceId: str | None = None):
    if replaceId is not None and kind != "photo":
        raise HTTPException(400, "仅照片支持按文件替换")
    name = (file.filename or "").replace("\\", "/").rsplit("/", 1)[-1]
    if not name:
        raise HTTPException(400, "请选择文件")
    extension = Path(name).suffix.lower()
    media_type = IMAGE_TYPES.get(extension)
    if kind in {"cover", "photo"} and media_type is None:
        raise HTTPException(400, "图片仅支持 JPG、PNG、WebP、GIF 和 AVIF")
    content = file.file.read(MAX_UPLOAD + 1)
    if not content or len(content) > MAX_UPLOAD:
        raise HTTPException(400, "文件大小须在 1 字节到 25 MB 之间")
    if kind == "demo":
        if extension not in {".zip", ".html", ".htm"}:
            raise HTTPException(400, "公开试用成品仅支持 ZIP、HTML 和 HTM")
        if extension == ".zip" and not is_zipfile(BytesIO(content)):
            raise HTTPException(400, "请选择有效的 ZIP 文件")
    file_id = uuid4().hex
    saved_path = None
    try:
        with database() as db:
            db.execute("BEGIN IMMEDIATE")
            project = get_project(db, project_id)
            if kind in PUBLIC_KINDS:
                saved_path = store_asset(project_id, kind, file_id, name, content)
                content = b""
                db.execute("DELETE FROM assets WHERE project_id = ? AND kind = ?", (project_id, kind))
            if replaceId is not None:
                updated = db.execute(
                    "UPDATE assets SET id = ?, name = ?, media_type = ?, content = ? "
                    "WHERE id = ? AND project_id = ? AND kind = 'photo'",
                    (file_id, name, media_type, content, replaceId, project_id),
                )
                if not updated.rowcount:
                    raise HTTPException(404, "要替换的照片不存在")
                description = project.get("description", "")
                format = project.get("descriptionFormat")
                if format == "formatted":
                    revised = description.replace(f"![照片](asset:{replaceId})", f"![照片](asset:{file_id})")
                elif format == "rich":
                    revised = description.replace(f'"assetId":"{replaceId}"', f'"assetId":"{file_id}"')
                else:
                    revised = description
                if revised != description:
                    project["description"] = revised
                    db.execute("UPDATE projects SET content = ? WHERE id = ?",
                               (json.dumps(project, ensure_ascii=False), project_id))
            else:
                db.execute(
                    "INSERT INTO assets VALUES (?, ?, ?, ?, ?, ?)",
                    (file_id, project_id, name, kind, media_type or "application/octet-stream", content),
                )
            result = describe(db, project)
            if replaceId is not None:
                result["replacementPhotoId"] = file_id
            return result
    except Exception:
        if saved_path is not None:
            saved_path.unlink(missing_ok=True)
        raise


@app.delete("/api/projects/{project_id}/files/{file_id}", status_code=204)
def delete_file(project_id: str, file_id: str):
    with database() as db:
        deleted = db.execute("DELETE FROM assets WHERE id = ? AND project_id = ?", (file_id, project_id))
        if not deleted.rowcount:
            raise HTTPException(404, "文件不存在")


@app.get("/api/assets/{file_id}")
def download(file_id: str):
    with database() as db:
        asset = db.execute("SELECT * FROM assets WHERE id = ?", (file_id,)).fetchone()
    if asset is None:
        raise HTTPException(404, "文件不存在")
    headers = {}
    if asset["kind"] in {"attachment", "demo"}:
        headers = {
            "Content-Disposition": f"attachment; filename*=UTF-8''{quote(asset['name'], safe='')}",
        }
    if asset["kind"] in PUBLIC_KINDS and not asset["content"]:
        path = asset_path(asset["project_id"], asset["kind"], asset["id"], asset["name"])
        if not path.is_file():
            raise HTTPException(404, "公开素材文件不存在")
        return FileResponse(path, media_type=asset["media_type"], headers=headers)
    return Response(asset["content"], media_type=asset["media_type"], headers=headers)


@app.get("/api/projects/{project_id}/run")
def run_status(project_id: str):
    with database() as db:
        get_project(db, project_id)
    return get_status(project_id)


@app.post("/api/projects/{project_id}/run")
def run_project(project_id: str):
    with database() as db:
        project = get_project(db, project_id)
    if project.get("launchKind", "none") == "none":
        raise HTTPException(400, "尚未配置本地启动方式")
    return start(project)


@app.get("/{path:path}", include_in_schema=False)
def frontend(path: str):
    if path == "api" or path.startswith("api/"):
        raise HTTPException(404)
    if path in {"", "manage", "manage/"}:
        path = "index.html"
    file = (DIST / path).resolve()
    if file.is_relative_to(DIST.resolve()) and file.is_file():
        return FileResponse(file)
    raise HTTPException(404, "请先构建前端，或通过 Vite 开发地址打开作品集")
