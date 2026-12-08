import os
from pathlib import Path

from fastapi import HTTPException

from .storage import ROOT

ASSET_DIR = Path(
    os.environ.get("PORTFOLIO_ASSET_DIR")
    or os.environ.get("PORTFOLIO_ASSET_REPO")
    or ROOT.parent / "Work presentation assets"
)
PUBLIC_KINDS = {"cover", "demo"}
MAX_UPLOAD = 25 * 1024 * 1024


def asset_path(project_id, kind, file_id, name):
    return ASSET_DIR / kind / project_id / (file_id + Path(name).suffix.lower())


def store_asset(project_id, kind, file_id, name, content):
    path = asset_path(project_id, kind, file_id, name)
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open("xb") as target:
            target.write(content)
    except OSError as error:
        raise HTTPException(503, "本地素材目录写入失败") from error
    return path
