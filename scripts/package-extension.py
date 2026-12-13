from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
extension = root / "extension"
output = root / "public" / "comix-quality-finder-extension.zip"
ranking_source = root / "shared" / "ranking.js"
if not ranking_source.is_file():
    raise SystemExit(f"Shared ranking source missing: {ranking_source}")
(extension / "ranking.js").write_bytes(ranking_source.read_bytes())
(root / "public" / "ranking.js").write_bytes(ranking_source.read_bytes())
(extension / "quality-core.js").write_bytes((root / "shared" / "quality-core.js").read_bytes())
files = sorted(path for path in extension.iterdir() if path.is_file())
if not files:
    raise SystemExit("No extension files found")
output.parent.mkdir(parents=True, exist_ok=True)
with ZipFile(output, "w", compression=ZIP_DEFLATED, compresslevel=9) as archive:
    for path in files:
        info = ZipInfo(path.name, date_time=(2020, 1, 1, 0, 0, 0))
        info.compress_type = ZIP_DEFLATED
        info.external_attr = 0o100644 << 16
        data = path.read_bytes()
        if path.suffix in {".js", ".json", ".html", ".css"}:
            data = data.replace(b"\r\n", b"\n")  # same ZIP bytes whatever the checkout line endings
        archive.writestr(info, data, compress_type=ZIP_DEFLATED, compresslevel=9)
print(f"Wrote {output.relative_to(root)} with {len(files)} extension files ({output.stat().st_size} bytes)")
