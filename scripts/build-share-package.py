#!/usr/bin/env python3
"""Build a deterministic, hash-manifested Antigravity skills candidate ZIP."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path


VERSION = "v0.6.3"
ARCHIVE_ROOT = f"antigravity-optimization-skills-{VERSION}"
ARCHIVE_TIMESTAMP = (2026, 1, 1, 0, 0, 0)
QODER_REPOSITORY = "https://github.com/liushikuan63/Qoder-Optimization"
QODER_VERSION = "v0.4.2"
QODER_CANDIDATE_VERSION = "v0.4.4"
QODER_COMMIT = "e01e633f481d37d1da8fe5011017ec417172ebf9"
QODER_CORE_ARTIFACT_NAME = "Qoder-Optimization-0.4.2.zip"
QODER_CORE_ARTIFACT_SHA256 = "b0553de4ea4d48de5c6f6be2a5c0de15ea83fdd39bdd7e84bcab6d8707fdd08c"
QODER_RELEASE_URL = f"{QODER_REPOSITORY}/releases/tag/{QODER_VERSION}"
REPOSITORY_ROOT = Path(__file__).resolve().parents[1]
PACKAGE_ROOT_FILES = (
    Path("README.md"),
    Path("CHANGELOG.md"),
    Path("SOURCE-PINS.json"),
    Path("LICENSE"),
    Path("notices/LICENSE-pstack.txt"),
    Path("notices/LICENSE-Qoder-Optimization.txt"),
    Path("scripts/install-antigravity-triage-route.mjs"),
    Path("scripts/install-antigravity-memory-boundary.mjs"),
    Path("scripts/verify-antigravity-plugin-route.mjs"),
)


def sha256_bytes(content: bytes) -> str:
    return hashlib.sha256(content).hexdigest()


def collect_package_files() -> list[Path]:
    paths = list(PACKAGE_ROOT_FILES)
    skills_root = REPOSITORY_ROOT / "skills"
    if not skills_root.is_dir():
        raise ValueError("required skills directory is missing")

    paths.extend(
        Path("skills") / item.relative_to(skills_root)
        for item in skills_root.rglob("*")
        if item.is_file()
    )

    resolved: list[Path] = []
    for relative_path in sorted(paths, key=lambda item: item.as_posix()):
        source = REPOSITORY_ROOT / relative_path
        if relative_path.is_absolute() or ".." in relative_path.parts:
            raise ValueError(f"package path escapes the repository: {relative_path}")
        if source.is_symlink() or not source.is_file():
            raise ValueError(f"required package file is missing or unsafe: {relative_path}")
        resolved.append(relative_path)
    if len(resolved) != len(set(resolved)):
        raise ValueError("package file list contains duplicate paths")
    return resolved


def source_metadata() -> dict[str, object]:
    head_result = subprocess.run(
        ["git", "-C", str(REPOSITORY_ROOT), "rev-parse", "HEAD"],
        check=False,
        capture_output=True,
        text=True,
    )
    head = head_result.stdout.strip() if head_result.returncode == 0 else "unknown"

    status_result = subprocess.run(
        ["git", "-C", str(REPOSITORY_ROOT), "status", "--porcelain", "--untracked-files=all"],
        check=False,
        capture_output=True,
        text=True,
    )
    dirty = status_result.returncode != 0 or bool(status_result.stdout.strip())
    return {"sourceHead": head, "sourceWorkingTreeDirty": dirty}


def validate_source_pins(pins: object) -> dict[str, object]:
    if not isinstance(pins, dict):
        raise ValueError("source pins do not match the supported format")
    upstream = pins.get("qoderOptimization")
    if pins.get("formatVersion") != 1 or not isinstance(upstream, dict):
        raise ValueError("source pins do not match the supported format")
    if upstream.get("repository") != QODER_REPOSITORY:
        raise ValueError("Qoder source repository does not match the reviewed source")
    if upstream.get("version") != QODER_VERSION:
        raise ValueError(f"Qoder source version must be {QODER_VERSION}")
    if upstream.get("tag") != upstream.get("version"):
        raise ValueError("Qoder source tag must match the pinned version")

    if upstream.get("status") != "pinned":
        raise ValueError(f"Qoder {QODER_VERSION} source commit and core artifact must be pinned")
    if upstream.get("commit") != QODER_COMMIT:
        raise ValueError(f"Qoder {QODER_VERSION} source commit does not match the reviewed pin")

    artifact = upstream.get("coreArtifact")
    if not isinstance(artifact, dict) or artifact.get("name") != QODER_CORE_ARTIFACT_NAME:
        raise ValueError(f"Qoder {QODER_VERSION} core artifact name does not match the pinned version")
    if artifact.get("sha256") != QODER_CORE_ARTIFACT_SHA256:
        raise ValueError(f"Qoder {QODER_VERSION} core artifact SHA-256 does not match the reviewed pin")

    verification = upstream.get("releaseVerification")
    if not isinstance(verification, dict) or verification.get("status") not in {"pending", "verified"}:
        raise ValueError(f"Qoder {QODER_VERSION} release verification status is invalid")
    if verification["status"] == "pending" and (verification.get("url") is not None or verification.get("verifiedAt") is not None):
        raise ValueError("pending Qoder release verification cannot include publication evidence")
    if verification["status"] == "verified" and (
        verification.get("url") != QODER_RELEASE_URL
        or not isinstance(verification.get("verifiedAt"), str)
        or not verification["verifiedAt"].strip()
    ):
        raise ValueError("verified Qoder release must include its exact public release URL and verification time")

    delta = pins.get("qoderCandidateDelta")
    if not isinstance(delta, dict) or delta.get("version") != QODER_CANDIDATE_VERSION:
        raise ValueError(f"Qoder candidate delta version must be {QODER_CANDIDATE_VERSION}")
    if delta.get("status") not in {"pending", "pinned"}:
        raise ValueError("Qoder candidate delta status must be pending or pinned")
    paths = delta.get("paths")
    if not isinstance(paths, list) or not paths or any(not isinstance(item, str) or not item.strip() for item in paths):
        raise ValueError("Qoder candidate delta must list its source paths")
    source_hashes = delta.get("sourceFileHashes")
    core_paths = delta.get("corePackagePaths")
    core_hashes = delta.get("corePackageSha256")
    source_only_paths = delta.get("sourceOnlyPaths")
    license_sha256 = delta.get("licenseSha256")
    path_set = set(paths)
    if len(path_set) != len(paths):
        raise ValueError("Qoder candidate delta source paths must be unique")
    if not isinstance(source_hashes, dict) or set(source_hashes) != path_set:
        raise ValueError("pinned Qoder delta requires a hash for every source path")
    if any(not isinstance(value, str) or not re.fullmatch(r"[0-9a-f]{64}", value) for value in source_hashes.values()):
        raise ValueError("Qoder candidate source file hashes must be SHA-256 values")
    if not isinstance(core_paths, list) or not isinstance(source_only_paths, list):
        raise ValueError("Qoder candidate delta must distinguish packaged and source-only paths")
    members = core_paths + source_only_paths
    if len(members) != len(paths) or set(members) != path_set:
        raise ValueError("Qoder package membership must cover each source path exactly once")
    if not isinstance(core_hashes, dict) or set(core_hashes) != set(core_paths):
        raise ValueError("Qoder core ZIP hashes must cover exactly the packaged source paths")
    for name, digest in core_hashes.items():
        if not isinstance(digest, str) or not re.fullmatch(r"[0-9a-f]{64}", digest):
            raise ValueError(f"Invalid Qoder core ZIP SHA-256 for {name}")
        # Qoder normalizes Windows script line endings when building the ZIP.
        if not name.endswith((".ps1", ".cmd", ".bat")) and digest != source_hashes[name]:
            raise ValueError(f"Unexpected Qoder source and ZIP hash difference for {name}")
    if not isinstance(license_sha256, str) or not re.fullmatch(r"[0-9a-f]{64}", license_sha256):
        raise ValueError("pinned Qoder delta requires the upstream LICENSE SHA-256")
    delta_verification = delta.get("releaseVerification")
    if not isinstance(delta_verification, dict) or delta_verification.get("status") not in {"pending", "verified"}:
        raise ValueError("Qoder candidate delta release verification status is invalid")
    if delta["status"] == "pending":
        if delta.get("commit") is not None or delta.get("coreArtifact") is not None:
            raise ValueError("pending Qoder candidate delta cannot claim an immutable source or artifact")
        if delta_verification != {"status": "pending", "url": None, "verifiedAt": None}:
            raise ValueError("pending Qoder candidate delta cannot include publication evidence")
    else:
        if not isinstance(delta.get("commit"), str) or not re.fullmatch(r"[0-9a-f]{40}", delta["commit"]):
            raise ValueError("pinned Qoder candidate delta requires a full source commit")
        artifact = delta.get("coreArtifact")
        if not isinstance(artifact, dict) or artifact.get("name") != "Qoder-Optimization-0.4.4.zip" or not isinstance(artifact.get("sha256"), str) or not re.fullmatch(r"[0-9a-f]{64}", artifact["sha256"]):
            raise ValueError("pinned Qoder candidate delta requires its exact core artifact identity")
        delta_release_url = f"{QODER_REPOSITORY}/releases/tag/{QODER_CANDIDATE_VERSION}"
        if delta_verification["status"] == "pending" and (delta_verification.get("url") is not None or delta_verification.get("verifiedAt") is not None):
            raise ValueError("pending Qoder candidate delta release verification cannot include publication evidence")
        if delta_verification["status"] == "verified" and (delta_verification.get("url") != delta_release_url or not isinstance(delta_verification.get("verifiedAt"), str) or not delta_verification["verifiedAt"].strip()):
            raise ValueError("verified Qoder candidate delta must include its exact release URL and verification time")
    return pins


def read_source_pins() -> dict[str, object]:
    try:
        pins = json.loads((REPOSITORY_ROOT / "SOURCE-PINS.json").read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        raise ValueError(f"source pins are missing or invalid: {error}") from error
    return validate_source_pins(pins)


def make_zip_info(archive_path: str) -> zipfile.ZipInfo:
    info = zipfile.ZipInfo(archive_path, date_time=ARCHIVE_TIMESTAMP)
    info.compress_type = zipfile.ZIP_DEFLATED
    info.create_system = 3
    info.external_attr = (0o100644 << 16)
    return info


def ensure_output_is_external(output_path: Path) -> None:
    output_directory = output_path.parent.resolve()
    try:
        output_directory.relative_to(REPOSITORY_ROOT)
    except ValueError:
        return
    raise ValueError("generated ZIP and manifests must be outside the source checkout")


def write_atomic(path: Path, content: bytes) -> None:
    temporary_path: Path | None = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="wb",
            dir=path.parent,
            prefix=f".{path.name}.",
            suffix=".tmp",
            delete=False,
        ) as temporary_file:
            temporary_path = Path(temporary_file.name)
            temporary_file.write(content)
            temporary_file.flush()
            os.fsync(temporary_file.fileno())
        os.replace(temporary_path, path)
    finally:
        if temporary_path is not None and temporary_path.exists():
            temporary_path.unlink()


def build_package(
    output_argument: str, force: bool = False, release: bool = False, *, short_root: bool = False
) -> tuple[Path, str, int]:
    archive_root = f"ag-{VERSION}" if short_root else ARCHIVE_ROOT
    output_path = Path(output_argument).expanduser().resolve()
    if output_path.suffix.lower() != ".zip":
        raise ValueError("output path must end in .zip")
    ensure_output_is_external(output_path)
    output_path.parent.mkdir(parents=True, exist_ok=True)

    sha_path = Path(f"{output_path}.sha256")
    files_path = Path(f"{output_path}.files.sha256")
    existing = [path for path in (output_path, sha_path, files_path) if path.exists()]
    if existing and not force:
        raise FileExistsError(
            "output already exists, pass --force to replace this candidate: "
            + ", ".join(str(path) for path in existing)
        )

    package_paths = collect_package_files()
    pins = read_source_pins()
    upstream = pins["qoderOptimization"]
    if release and (pins["qoderCandidateDelta"]["status"] != "pinned" or pins["qoderCandidateDelta"]["releaseVerification"]["status"] != "verified"):
        raise ValueError("release archives require the immutable and publicly verified Qoder v0.4.4 source and core artifact")
    metadata = source_metadata()
    if release and (metadata["sourceWorkingTreeDirty"] or metadata["sourceHead"] == "unknown"):
        raise ValueError("release archives require a clean source checkout and a known commit")
    file_records = []
    source_contents: list[tuple[Path, bytes]] = []
    for relative_path in package_paths:
        if release:
            # Git blobs also pin line endings across checkouts.
            git_object = f"{metadata['sourceHead']}:{relative_path.as_posix()}"
            blob = subprocess.run(["git", "-C", str(REPOSITORY_ROOT), "cat-file", "blob", git_object], capture_output=True)
            if blob.returncode != 0:
                raise ValueError(f"release file is absent from the source commit: {relative_path}")
            content = blob.stdout
        else:
            content = (REPOSITORY_ROOT / relative_path).read_bytes()
        source_contents.append((relative_path, content))
        file_records.append(
            {"path": relative_path.as_posix(), "sha256": sha256_bytes(content)}
        )

    manifest = {
        "formatVersion": 1,
        "version": VERSION,
        "candidate": not release,
        "sourcePins": pins,
        **metadata,
        "files": file_records,
    }
    manifest_bytes = (json.dumps(manifest, ensure_ascii=False, indent=2) + "\n").encode("utf-8")

    temporary_zip: Path | None = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="wb",
            dir=output_path.parent,
            prefix=f".{output_path.name}.",
            suffix=".tmp",
            delete=False,
        ) as temporary_file:
            temporary_zip = Path(temporary_file.name)

        with zipfile.ZipFile(temporary_zip, mode="w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
            for relative_path, content in source_contents:
                archive.writestr(
                    make_zip_info(f"{archive_root}/{relative_path.as_posix()}"),
                    content,
                    compress_type=zipfile.ZIP_DEFLATED,
                    compresslevel=9,
                )
            archive.writestr(
                make_zip_info(f"{archive_root}/SHARE-MANIFEST.json"),
                manifest_bytes,
                compress_type=zipfile.ZIP_DEFLATED,
                compresslevel=9,
            )

        with zipfile.ZipFile(temporary_zip, mode="r") as archive:
            names = archive.namelist()
            if len(names) != len(set(names)) or archive.testzip() is not None:
                raise ValueError("generated ZIP failed its integrity check")
            if any(name.startswith("/") or ".." in Path(name).parts for name in names):
                raise ValueError("generated ZIP contains an unsafe archive path")
            if len(names) != len(source_contents) + 1:
                raise ValueError("generated ZIP file count does not match its source manifest")

        zip_hash = hashlib.sha256(temporary_zip.read_bytes()).hexdigest()
        archive_hash_lines = []
        with zipfile.ZipFile(temporary_zip, mode="r") as archive:
            for archive_name in archive.namelist():
                archive_hash_lines.append(
                    f"{sha256_bytes(archive.read(archive_name))}  {archive_name}"
                )

        os.replace(temporary_zip, output_path)
        temporary_zip = None
        write_atomic(sha_path, f"{zip_hash}  {output_path.name}\n".encode("utf-8"))
        write_atomic(files_path, ("\n".join(archive_hash_lines) + "\n").encode("utf-8"))
        return output_path, zip_hash, len(source_contents) + 1
    finally:
        if temporary_zip is not None and temporary_zip.exists():
            temporary_zip.unlink()


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", required=True, help="output ZIP path outside the source checkout")
    parser.add_argument("--force", action="store_true", help="replace an existing ZIP and its manifests")
    parser.add_argument("--release", action="store_true", help="build from the clean source commit for a formal release")
    parser.add_argument("--short-root", action="store_true", help="use ag-<version> for deep Windows extraction paths")
    return parser.parse_args()


def main() -> int:
    arguments = parse_args()
    try:
        output_path, zip_hash, file_count = build_package(
            arguments.output, force=arguments.force, release=arguments.release, short_root=arguments.short_root
        )
    except (OSError, ValueError, zipfile.BadZipFile) as error:
        print(f"ERROR: {error}", file=sys.stderr)
        return 2

    print(f"ZIP: {output_path}")
    print(f"SHA256: {zip_hash}")
    print(f"FILES: {file_count}")
    print(f"SHA256 MANIFEST: {output_path}.sha256")
    print(f"FILE MANIFEST: {output_path}.files.sha256")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
