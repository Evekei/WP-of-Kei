from io import BytesIO
from mimetypes import guess_type
from pathlib import Path, PurePosixPath
from zipfile import BadZipFile, ZipFile

from fastapi import APIRouter, HTTPException
from fastapi.responses import Response

from .public_assets import MAX_UPLOAD, asset_path
from .storage import database

router = APIRouter()


@router.get("/api/trials/{file_id}/{member_path:path}")
def trial_file(file_id: str, member_path: str):
    path = PurePosixPath(member_path)
    if not path.parts or path.is_absolute() or ".." in path.parts or any(c in member_path for c in "\\:\0"):
        raise HTTPException(404, "试用文件不存在")

    with database() as db:
        asset = db.execute(
            "SELECT * FROM assets WHERE id = ? AND kind = 'demo'", (file_id,)
        ).fetchone()
    if asset is None:
        raise HTTPException(404, "试用成品不存在")

    suffix = Path(asset["name"]).suffix.lower()
    source = (BytesIO(asset["content"]) if asset["content"] else
              asset_path(asset["project_id"], "demo", file_id, asset["name"]))
    try:
        if suffix == ".zip":
            with ZipFile(source) as archive:
                member = archive.getinfo(path.as_posix())
                if member.is_dir():
                    raise HTTPException(404, "试用文件不存在")
                if member.file_size > MAX_UPLOAD:
                    raise HTTPException(413, "试用包内的单个文件不能超过 25 MB")
                content = archive.read(member)
        elif suffix in {".html", ".htm"} and path.as_posix() == "index" + suffix:
            content = source.getvalue() if isinstance(source, BytesIO) else source.read_bytes()
        else:
            raise HTTPException(404, "试用文件不存在")
    except (KeyError, FileNotFoundError):
        raise HTTPException(404, "试用文件不存在，请检查包内入口路径") from None
    except (BadZipFile, NotImplementedError, RuntimeError):
        raise HTTPException(422, "无法读取试用 ZIP") from None

    media_type = ("text/javascript" if path.suffix.lower() in {".js", ".mjs"} else
                  guess_type(path.name)[0] or "application/octet-stream")
    return Response(content, media_type=media_type, headers={
        "Content-Security-Policy": "sandbox allow-scripts allow-downloads",
        "Access-Control-Allow-Origin": "null",
    })
