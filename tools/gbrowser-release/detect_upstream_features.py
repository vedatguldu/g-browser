#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Detect new or modified upstream Floorp & Firefox Runtime features between two Git refs.
Produces structured JSON, newline-delimited changed file lists, and Turkish/English Markdown summaries.
"""

import argparse
import json
import subprocess
import sys
from collections import defaultdict
from pathlib import Path

TRACKED_PREFIXES = (
    "browser-features/",
    "libs/ui/",
    "i18n/",
    "tools/patches/",
    ".github/patches/",
    "floorp-runtime.lock.json",
)


def read_runtime_info(root: Path) -> dict:
    lock_path = root / "floorp-runtime.lock.json"
    info = {
        "ref": "unknown",
        "commit": "unknown",
        "firefox_version": "unknown",
        "build_id": "unknown",
    }
    if not lock_path.is_file():
        return info
    try:
        data = json.loads(lock_path.read_text(encoding="utf-8"))
        src = data.get("source", {})
        info["ref"] = str(src.get("ref") or "unknown")
        info["commit"] = str(src.get("commit") or "unknown")
        for art in data.get("artifacts", []):
            if art.get("platform") == "windows" and art.get("architecture") == "x86_64":
                info["firefox_version"] = str(art.get("version") or "unknown")
                info["build_id"] = str(art.get("buildId") or "unknown")
                break
        if info["firefox_version"] == "unknown" and data.get("artifacts"):
            first = data["artifacts"][0]
            info["firefox_version"] = str(first.get("version") or "unknown")
            info["build_id"] = str(first.get("buildId") or "unknown")
    except Exception as exc:
        print(f"[detect_upstream_features] Warning: could not parse lockfile: {exc}", file=sys.stderr)
    return info


def classify_area(rel_path: str) -> str:
    p = rel_path.replace("\\", "/")
    if p == "floorp-runtime.lock.json":
        return "firefox-runtime-engine"
    if p.startswith(("tools/patches/", ".github/patches/")):
        return "runtime-patches"
    if p.startswith("i18n/"):
        return "i18n-locales"
    if p.startswith("libs/ui/"):
        return "ui-library"
    if p.startswith("browser-features/chrome/common/"):
        parts = p.split("/")
        return f"chrome/{parts[3]}" if len(parts) > 3 else "chrome"
    if p.startswith("browser-features/"):
        parts = p.split("/")
        return parts[1] if len(parts) > 1 else "browser-features"
    return "other"


def git_diff_name_status(root: Path, base: str, head: str) -> list[tuple[str, str]]:
    cmd = ["git", "-C", str(root), "diff", "--name-status", f"{base}..{head}"]
    res = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if res.returncode != 0:
        raise RuntimeError(f"git diff failed ({res.returncode}): {res.stderr.strip()}")
    entries = []
    for line in res.stdout.splitlines():
        if not line.strip():
            continue
        parts = line.split("\t")
        status = parts[0].strip()
        path_str = parts[-1].strip()
        entries.append((status, path_str))
    return entries


def git_commit_subjects(root: Path, base: str, head: str, limit: int = 30) -> list[str]:
    cmd = ["git", "-C", str(root), "log", "--no-merges", f"-n{limit}", "--format=%h %s", f"{base}..{head}"]
    res = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if res.returncode != 0:
        return []
    return [ln.strip() for ln in res.stdout.splitlines() if ln.strip()]


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="Detect new/changed upstream Floorp & Firefox features.")
    parser.add_argument("--root", default=str(Path(__file__).resolve().parents[2]), help="Repository root")
    parser.add_argument("--base", required=True, help="Base git ref/SHA (e.g. main)")
    parser.add_argument("--head", default="HEAD", help="Head git ref/SHA")
    parser.add_argument("--json-out", required=True, help="Path to write JSON report")
    parser.add_argument("--files-out", default=None, help="Path to write newline-delimited tracked changed files")
    parser.add_argument("--md-out", default=None, help="Path to write Markdown summary")
    args = parser.parse_args(argv)

    root = Path(args.root).resolve()
    entries = git_diff_name_status(root, args.base, args.head)
    commits = git_commit_subjects(root, args.base, args.head)
    runtime_info = read_runtime_info(root)

    tracked = []
    added_files = []
    modified_files = []
    areas = defaultdict(lambda: {"added": [], "modified": [], "deleted": []})

    for status, rel in entries:
        if not rel.startswith(TRACKED_PREFIXES):
            continue
        code = status[0]
        tracked.append({"status": status, "path": rel})
        area = classify_area(rel)
        if code == "A":
            added_files.append(rel)
            areas[area]["added"].append(rel)
        elif code == "D":
            areas[area]["deleted"].append(rel)
        else:
            modified_files.append(rel)
            areas[area]["modified"].append(rel)

    report = {
        "base": args.base,
        "head": args.head,
        "runtime": runtime_info,
        "total_diff_files": len(entries),
        "tracked_feature_files_count": len(tracked),
        "added_files": added_files,
        "modified_files": modified_files,
        "areas": {k: dict(v) for k, v in sorted(areas.items())},
        "recent_commits": commits,
    }

    json_path = Path(args.json_out)
    json_path.parent.mkdir(parents=True, exist_ok=True)
    json_path.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    if args.files_out:
        files_path = Path(args.files_out)
        files_path.parent.mkdir(parents=True, exist_ok=True)
        existing_changed = [
            f for f in sorted(set(added_files + modified_files)) if (root / f).is_file()
        ]
        files_path.write_text("\n".join(existing_changed) + ("\n" if existing_changed else ""), encoding="utf-8")

    if args.md_out:
        md_lines = [
            "## Upstream Özellik ve Motor Değişiklik Özeti",
            "",
            f"- **Firefox / Gecko Motor Sürümü:** `Firefox {runtime_info['firefox_version']}` (`{runtime_info['ref']}`, BuildID `{runtime_info['build_id']}`)",
            f"- **Toplam Değişen Dosya:** {len(entries)}",
            f"- **İzlenen UI / Özellik / Çeviri / Yama Dosyası:** {len(tracked)} ({len(added_files)} yeni, {len(modified_files)} güncellenen)",
            "",
        ]
        if areas:
            md_lines.append("### Etkilenen Özellik Modülleri")
            md_lines.append("")
            for area_name, detail in sorted(areas.items()):
                md_lines.append(
                    f"- **`{area_name}`**: {len(detail['added'])} yeni, {len(detail['modified'])} güncel, {len(detail['deleted'])} silinen dosya"
                )
            md_lines.append("")
        if commits:
            md_lines.append("### Öne Çıkan Upstream Değişiklikleri")
            md_lines.append("")
            for c in commits[:15]:
                md_lines.append(f"- `{c}`")
            md_lines.append("")
        md_path = Path(args.md_out)
        md_path.parent.mkdir(parents=True, exist_ok=True)
        md_path.write_text("\n".join(md_lines) + "\n", encoding="utf-8")

    print(
        f"[detect_upstream_features] Firefox {runtime_info['firefox_version']} ({runtime_info['ref']}): "
        f"{len(tracked)} tracked feature files ({len(added_files)} added, {len(modified_files)} modified)."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
