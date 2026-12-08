import shutil
import socket
import subprocess
import sys
import time
from pathlib import Path
from threading import Lock
from urllib.parse import urlsplit

from fastapi import HTTPException

from .storage import DATA

RUNS = {}
LOCK = Lock()


def web_port(url):
    if not url:
        return None
    parsed = urlsplit(url)
    if (
        parsed.scheme not in {"http", "https"}
        or parsed.hostname not in {"127.0.0.1", "localhost", "::1"}
        or parsed.username is not None
        or parsed.password is not None
    ):
        raise ValueError("访问地址必须是本机 HTTP 或 HTTPS 地址")
    return parsed.port or (443 if parsed.scheme == "https" else 80)


def launch_command(project):
    folder = Path(project["folder"]).expanduser()
    if not folder.is_absolute() or not folder.is_dir():
        raise HTTPException(400, "项目文件夹不存在，请检查本机绝对路径")
    kind = project["launchKind"]
    if kind == "compose":
        docker = shutil.which("docker")
        if docker is None:
            raise HTTPException(400, "找不到 Docker，请检查 Docker 安装和 PATH")
        for name in ("compose.yaml", "compose.yml", "docker-compose.yaml", "docker-compose.yml"):
            if (folder / name).is_file():
                return folder, [docker, "compose", "-f", name, "up", "-d"]
        raise HTTPException(400, "项目文件夹内找不到 Compose 配置文件")

    entry = (folder / project["entry"]).resolve()
    if not entry.is_relative_to(folder.resolve()) or not entry.is_file():
        raise HTTPException(400, "启动文件必须位于项目文件夹内")
    extension = entry.suffix.lower()
    if kind == "exe" and extension == ".exe":
        return folder, [str(entry)]
    if kind == "script" and extension == ".py":
        return folder, [sys.executable, str(entry)]
    if kind == "script" and extension == ".ps1":
        powershell = shutil.which("powershell") or shutil.which("pwsh")
        if powershell:
            return folder, [powershell, "-NoProfile", "-ExecutionPolicy", "RemoteSigned", "-File", str(entry)]
    raise HTTPException(400, "请使用 .exe、.py 或 .ps1，并确认对应的运行环境已安装")


def status(run):
    if run is None:
        return {"state": "idle"}
    code = run["process"].poll()
    if code not in (None, 0):
        with run["log"].open("rb") as log:
            log.seek(max(0, run["log"].stat().st_size - 2000))
            detail = log.read().decode("utf-8", errors="replace").strip()
        return {"state": "failed", "message": detail or f"启动失败，退出代码 {code}"}
    if run["kind"] == "compose" and code is None:
        return {"state": "starting"}
    url = run["url"]
    if url:
        try:
            with socket.create_connection((urlsplit(url).hostname, web_port(url)), timeout=0.2):
                return {"state": "ready", "url": url}
        except OSError:
            if time.monotonic() - run["started"] < 120:
                return {"state": "starting"}
            return {"state": "failed", "message": "服务端口未就绪，请检查项目日志和访问地址"}
    if code == 0:
        return {"state": "launched" if run["kind"] == "compose" else "exited"}
    return {"state": "ready"}


def get_status(project_id):
    with LOCK:
        return status(RUNS.get(project_id))


def start(project):
    project_id = project["id"]
    with LOCK:
        previous = RUNS.get(project_id)
        if previous:
            current = status(previous)
            if current["state"] in {"starting", "ready"} or previous["process"].poll() is None:
                return current
        folder, command = launch_command(project)
        logs = DATA / "logs"
        logs.mkdir(exist_ok=True)
        log_path = logs / f"{project_id}.log"
        try:
            with log_path.open("wb") as log:
                process = subprocess.Popen(
                    command, cwd=folder, stdin=subprocess.DEVNULL,
                    stdout=log, stderr=subprocess.STDOUT,
                    creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
                )
        except OSError as error:
            raise HTTPException(400, f"无法启动项目：{error}") from error
        RUNS[project_id] = {
            "process": process, "log": log_path, "kind": project["launchKind"],
            "url": project["openUrl"], "started": time.monotonic(),
        }
        return status(RUNS[project_id])
