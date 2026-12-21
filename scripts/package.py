"""Build native Orbit Check archives from a pinned, local Node distribution cache."""
import argparse
import gzip
import hashlib
import io
import json
from pathlib import Path
import tarfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
VERSION = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"]
LOCK = json.loads((ROOT / "scripts/node-runtime.json").read_text(encoding="utf-8"))
PREFIX = "Orbit-Check-" + VERSION
DOCS = ["LICENSE", "README.md", "README.zh-CN.md", "RESULTS.md", "CONTRIBUTING.md", "COMMUNITY.md"]
APP = [*DOCS, "Orbit-Check.html", "data/reference.json", "package.json", "ui/orbit.svg", "ui/style.css", "ui/app.js", "ui/index.html",
       "bin/desktop.mjs", "bin/orbit-check.mjs", "bin/registry.mjs", "bin/portable.mjs"]
APP += ["src/" + s + ".mjs" for s in
        "check community desktop discussion forum labels library ollama opencode registry report runtime schema".split()]
EPOCH = 1767225600


def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def get_runtime(cache, target):
    win = target.startswith("win-")
    name = f"node-v{LOCK['version']}-{target}"
    path = cache / (name + (".zip" if win else ".tar.gz"))
    if digest(path) != LOCK["sha256"][target]:
        raise ValueError("Invalid Node.js archive: " + path.name)
    if win:
        with zipfile.ZipFile(path) as z:
            return z.read(name + "/node.exe"), z.read(name + "/LICENSE")
    with tarfile.open(path, "r:gz") as tar:
        return tuple(tar.extractfile(name + "/" + member).read() for member in ["bin/node","LICENSE"])


def build(cache, out, target):
    win = target.startswith("win-")
    binary, license_text = get_runtime(cache, target)
    entries = {"app/" + name: (ROOT / name).read_bytes() for name in APP}
    entries["runtime/LICENSE"] = license_text
    entries["runtime/node" + (".exe" if win else "")] = binary
    launch = ["Start Orbit Check.cmd", "orbit-check.cmd"] if win else ["orbit-check", "Start Orbit Check.command"]
    for name in ["README.txt", *launch]:
        source = (ROOT / "packaging" / name).read_text(encoding="utf-8")
        entries[name] = (source.replace("\n","\r\n") if win else source).encode()
    output = out / (PREFIX + "-" + target + (".zip" if win else ".tar.gz"))
    if win:
        with zipfile.ZipFile(output, "w", compression=zipfile.ZIP_DEFLATED) as z:
            for name, raw in sorted(entries.items()):
                info = zipfile.ZipInfo("Orbit-Check/" + name, (2026, 1, 1, 0, 0, 0))
                info.create_system = 0
                info.external_attr = 32
                z.writestr(info, raw, compress_type=zipfile.ZIP_DEFLATED, compresslevel=6)
    else:
        with output.open("wb") as stream, gzip.GzipFile(fileobj=stream, filename="", mode="wb", compresslevel=6, mtime=0) as gz:
            with tarfile.open(fileobj=gz, mode="w|", format=tarfile.USTAR_FORMAT) as tar:
                for name, raw in sorted(entries.items()):
                    info = tarfile.TarInfo("Orbit-Check/" + name)
                    info.mode = 0o755 if name in launch or name == "runtime/node" else 0o644
                    info.mtime = EPOCH
                    info.size = len(raw)
                    tar.addfile(info, io.BytesIO(raw))
    print(output.name, output.stat().st_size, flush=True)
    return output


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--cache", required=True, type=Path)
    parser.add_argument("--out", required=True, type=Path)
    args = parser.parse_args()
    args.out.mkdir(exist_ok=True, parents=True)
    outputs, pins = [], []
    for target in LOCK["sha256"]:
        path = build(args.cache, args.out, target)
        outputs.append(path)
        if not target.startswith("win-"):
            pins.append(f"  {target}) expected='{digest(path)}' ;;")
    script = (ROOT / "packaging/install.sh.in").read_text(encoding="utf-8")
    installer = args.out / "install.sh"
    installer.write_bytes(script.replace("@VERSION@", VERSION).replace("@CHECKSUMS@", "\n".join(pins)).encode())
    outputs.append(installer)
    sums = "".join(f"{digest(p)}  {p.name}\n" for p in outputs)
    (args.out / "SHA256SUMS.txt").write_bytes(sums.encode())


if __name__ == "__main__":
    main()
