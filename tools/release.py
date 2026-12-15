"""Package the unpacked extension and standalone labs without machine metadata."""
from hashlib import sha256
from json import loads
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
source = root / "extension"
dist = root / "dist"
dist.mkdir(exist_ok=True)
manifest = loads((source / "manifest.json").read_text(encoding="utf-8"))
names = {"manifest.json", "touch.html", "touch-page.js", manifest["background"]["service_worker"]}
for script in manifest["content_scripts"]:
    names.update(script["js"])
files = {"ChartPad/" + name: source / name for name in names}
files["ChartPad/README.md"] = root / "docs" / "guide.zh-CN.md"
labs = {name: dist / name for name in ("ChartPad-Demo.html", "ChartPad-Test.html")}


def package(name, entries):
    target = dist / name
    with ZipFile(target, "w") as output:
        for filename, path in sorted(entries.items()):
            data = path.read_bytes()
            info = ZipInfo(filename, date_time=(2020, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            output.writestr(info, data, compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(target) as archive:
        for filename, path in entries.items():
            if archive.read(filename) != path.read_bytes():
                raise ValueError(f"Mismatch in {filename}")
    return f"{sha256(target.read_bytes()).hexdigest()}  {name}\n"


if __name__ == "__main__":
    if not all(path.is_file() for path in labs.values()):
        raise SystemExit("Run npm run build first.")
    checksums = package("ChartPad-Chrome.zip", files) + package("ChartPad-Offline.zip", labs)
    (dist / "SHA256SUMS.txt").write_text(checksums, encoding="utf-8")
    print(f"ChartPad {manifest['version']}")
    print(checksums, end="")
