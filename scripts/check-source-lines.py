from pathlib import Path

root = Path(__file__).resolve().parents[1]
extensions = {".py", ".js", ".jsx", ".css", ".mjs", ".html"}
directories = ("backend", "scripts", "frontend/src", "frontend/scripts", "frontend/samples")
files = [
    path
    for directory in directories
    for path in (root / directory).rglob("*")
    if path.is_file() and path.suffix in extensions
]
files.extend(path for path in (root / "frontend").iterdir() if path.suffix in extensions)
files.extend(path for path in (root / "static-release").iterdir() if path.suffix in extensions)
too_long = []
for path in files:
    lines = len(path.read_text(encoding="utf-8").splitlines())
    if lines > 500:
        too_long.append(f"{path.relative_to(root)}: {lines} lines")
if too_long:
    raise SystemExit("\n".join(too_long))
print(f"{len(files)} source files checked (500 lines max)")
