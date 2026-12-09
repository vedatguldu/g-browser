#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
G-Browser Brand Purity, Localization Completeness & WCAG 2.2 AA/AAA Quality Gate.
- --fix: applies deterministic G-Browser brand & locale value sanitization.
- --audit: enforces zero user-visible Floorp/Ablaze leaks, Turkish (tr-TR) i18n
  completeness on changed/added locale files, and zero WCAG 2.2 violations via
  comprehensive_a11y_scanner.py.
"""

import argparse
import json
import os
import re
import subprocess
import sys
from pathlib import Path

BRAND_LEAK_REGEX = re.compile(r"\b(Floorp|Ablaze)\b", re.IGNORECASE)

# Technical strings/URLs/IDs that are legitimately non-user-facing
ALLOWED_TECHNICAL_PATTERNS = (
    r"https?://github\.com/Floorp-Projects/[^\s\"'<>]*",
    r"Floorp-Projects/Floorp-Runtime",
    r"floorp-runtime\.lock\.json",
    r"floorp\.[a-zA-Z0-9_.-]+",
    r"chrome://[^\s\"'<>]+",
    r"resource://[^\s\"'<>]+",
    r"about:[a-zA-Z0-9_/?#=&.-]+",
    r"data-l10n-id=[\"'][^\"']+[\"']",
)
ALLOWED_RE = re.compile("|".join(ALLOWED_TECHNICAL_PATTERNS))

# Locale files where we audit ALL user-facing string values
USER_FACING_JSON_GLOBS = (
    "i18n/*/*.json",
    "browser-features/pages-*/src/lib/i18n/locales/*.json",
)

USER_FACING_HTML_GLOBS = (
    "browser-features/pages-*/index.html",
    "browser-features/pages-aboutDialog/public/aboutDialog.html",
    "docs/*.html",
    "docs/features/*.html",
)


def flatten_json_strings(obj, prefix="") -> list[tuple[str, str]]:
    items: list[tuple[str, str]] = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            key_path = f"{prefix}.{k}" if prefix else str(k)
            items.extend(flatten_json_strings(v, key_path))
    elif isinstance(obj, list):
        for idx, v in enumerate(obj):
            items.extend(flatten_json_strings(v, f"{prefix}[{idx}]"))
    elif isinstance(obj, str):
        items.append((prefix, obj))
    return items


def flatten_json_keys(obj, prefix="") -> set[str]:
    keys: set[str] = set()
    if isinstance(obj, dict):
        for k, v in obj.items():
            key_path = f"{prefix}.{k}" if prefix else str(k)
            if isinstance(v, dict):
                keys.update(flatten_json_keys(v, key_path))
            else:
                keys.add(key_path)
    return keys


def scan_brand_leaks(root: Path, changed_files: set[str] | None = None) -> list[dict]:
    leaks: list[dict] = []

    # 1. All locale JSON string values (keys are internal i18n IDs, values are user-visible text)
    seen_json: set[Path] = set()
    for pattern in USER_FACING_JSON_GLOBS:
        for fp in sorted(root.glob(pattern)):
            if fp in seen_json or not fp.is_file():
                continue
            seen_json.add(fp)
            rel = fp.relative_to(root).as_posix()
            try:
                data = json.loads(fp.read_text(encoding="utf-8"))
            except Exception as exc:
                leaks.append({
                    "category": "Locale JSON Parse Error",
                    "file": rel,
                    "line": 1,
                    "detail": f"Geçersiz JSON dosyası: {exc}",
                })
                continue
            for key_path, val in flatten_json_strings(data):
                cleaned = ALLOWED_RE.sub("", val)
                if BRAND_LEAK_REGEX.search(cleaned):
                    leaks.append({
                        "category": "Brand Leak (Locale Value)",
                        "file": rel,
                        "line": 1,
                        "detail": f"Anahtar `{key_path}` içinde marka sızıntısı: `{val[:120]}`",
                    })

    # 2. User-facing HTML pages (title, meta description, body text)
    seen_html: set[Path] = set()
    for pattern in USER_FACING_HTML_GLOBS:
        for fp in sorted(root.glob(pattern)):
            if fp in seen_html or not fp.is_file():
                continue
            seen_html.add(fp)
            rel = fp.relative_to(root).as_posix()
            for idx, line in enumerate(fp.read_text(encoding="utf-8", errors="ignore").splitlines(), 1):
                if "<!--" in line:
                    continue
                cleaned = ALLOWED_RE.sub("", line)
                if BRAND_LEAK_REGEX.search(cleaned):
                    leaks.append({
                        "category": "Brand Leak (HTML)",
                        "file": rel,
                        "line": idx,
                        "detail": f"HTML içeriğinde marka sızıntısı: `{line.strip()[:120]}`",
                    })

    # 3. Newly added or changed UI TSX files: check user-visible defaultValue / aria-label / title literals
    if changed_files:
        ui_attr_re = re.compile(
            r'(?:defaultValue\s*:\s*|aria-label\s*=\s*|tooltiptext\s*=\s*|placeholder\s*=\s*)["\']([^"\']*(?:Floorp|Ablaze)[^"\']*)["\']',
            re.IGNORECASE,
        )
        for rel in sorted(changed_files):
            if not rel.endswith(".tsx") or "/test/" in f"/{rel}/":
                continue
            fp = root / rel
            if not fp.is_file():
                continue
            for idx, line in enumerate(fp.read_text(encoding="utf-8", errors="ignore").splitlines(), 1):
                if line.strip().startswith(("//", "/*", "*")):
                    continue
                m = ui_attr_re.search(line)
                if m and not ALLOWED_RE.search(m.group(1)):
                    leaks.append({
                        "category": "Brand Leak (Changed UI TSX)",
                        "file": rel,
                        "line": idx,
                        "detail": f"Yeni/değişen UI bileşeninde marka sızıntısı: `{m.group(1)[:120]}`",
                    })

    return leaks


def check_turkish_l10n_completeness(root: Path, changed_files: set[str] | None = None) -> tuple[list[dict], dict]:
    """
    Compares en-US keys against tr-TR keys across chrome i18n and internal pages.
    Missing tr-TR keys in changed locale namespaces are blocking findings; existing
    pre-delta gaps are also summarized for visibility.
    """
    pairs: list[tuple[str, Path, Path]] = []

    chrome_en = root / "i18n" / "en-US" / "browser-chrome.json"
    chrome_tr = root / "i18n" / "tr-TR" / "browser-chrome.json"
    if chrome_en.is_file() and chrome_tr.is_file():
        pairs.append(("i18n/browser-chrome", chrome_en, chrome_tr))

    for en_file in sorted((root / "browser-features").glob("pages-*/src/lib/i18n/locales/en-US.json")):
        tr_file = en_file.parent / "tr-TR.json"
        ns = en_file.relative_to(root).parts[1]
        pairs.append((ns, en_file, tr_file))

    blocking_issues: list[dict] = []
    coverage_summary: dict[str, dict] = {}

    for ns, en_path, tr_path in pairs:
        en_rel = en_path.relative_to(root).as_posix()
        tr_rel = tr_path.relative_to(root).as_posix()
        en_keys = flatten_json_keys(json.loads(en_path.read_text(encoding="utf-8")))
        if not tr_path.is_file():
            blocking_issues.append({
                "category": "Missing Turkish Locale File",
                "file": tr_rel,
                "line": 1,
                "detail": f"`{ns}` için Türkçe yerelleştirme dosyası (`{tr_rel}`) bulunamadı.",
            })
            coverage_summary[ns] = {"en_keys": len(en_keys), "tr_keys": 0, "missing_count": len(en_keys)}
            continue

        tr_keys = flatten_json_keys(json.loads(tr_path.read_text(encoding="utf-8")))
        missing = sorted(en_keys - tr_keys)
        coverage_summary[ns] = {
            "en_keys": len(en_keys),
            "tr_keys": len(tr_keys),
            "missing_count": len(missing),
        }
        is_touched = bool(changed_files and (en_rel in changed_files or tr_rel in changed_files))
        if missing and is_touched:
            sample = ", ".join(f"`{k}`" for k in missing[:15])
            blocking_issues.append({
                "category": "Missing Turkish Translation Keys (Changed Namespace)",
                "file": tr_rel,
                "line": 1,
                "detail": f"`{ns}` alanında en-US'te bulunan {len(missing)} yeni anahtar tr-TR'de eksik: {sample}",
            })

    return blocking_issues, coverage_summary


def run_a11y_scanner(root: Path, json_out: Path, md_out: Path, files_from: Path | None = None) -> dict:
    scanner = root / "comprehensive_a11y_scanner.py"
    cmd = [
        sys.executable,
        str(scanner),
        "--root",
        str(root),
        "--json-out",
        str(json_out),
        "--md-out",
        str(md_out),
    ]
    if files_from and files_from.is_file():
        cmd.extend(["--files-from", str(files_from)])
    res = subprocess.run(cmd, cwd=str(root), capture_output=True, text=True, check=False)
    if res.returncode != 0 and not json_out.is_file():
        raise RuntimeError(f"a11y scanner crashed: {res.stderr.strip()}")
    return json.loads(json_out.read_text(encoding="utf-8"))


def run_deterministic_fixes(root: Path) -> None:
    scripts = [
        root / "branding" / "update_all_locales.py",
        root / "branding" / "update_gecko_branding.py",
        root / "branding" / "localize_gecko_menus.py",
        root / "branding" / "generate_branding.py",
    ]
    env = os.environ.copy()
    env.setdefault("QT_QPA_PLATFORM", "offscreen")
    for script in scripts:
        if script.is_file():
            print(f"[brand_l10n_gate] Running {script.relative_to(root)}...")
            subprocess.run([sys.executable, str(script)], cwd=str(root), env=env, check=True)

    # Ensure Lepton high-contrast accessibility footer stays intact
    lepton_footer = (
        "\n/* G-Browser WCAG 2.2 High Contrast Mode compliance */\n"
        "@media (forced-colors: active) {\n"
        "  :root, body, * {\n"
        "    forced-color-adjust: auto;\n"
        "  }\n"
        "}\n"
    )
    for rel in (
        "browser-features/skin/lepton/overlay/leptonChromeOverlay.css",
        "browser-features/skin/lepton/overlay/leptonContentOverlay.css",
    ):
        css_path = root / rel
        if css_path.is_file():
            content = css_path.read_text(encoding="utf-8", errors="ignore")
            if "@media (forced-colors" not in content:
                css_path.write_text(content + lepton_footer, encoding="utf-8")
                print(f"[brand_l10n_gate] Appended forced-colors block to {rel}")


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="G-Browser Brand, Localization & WCAG 2.2 Gate")
    parser.add_argument("--root", default=str(Path(__file__).resolve().parents[2]), help="Repository root")
    parser.add_argument("--fix", action="store_true", help="Run deterministic branding, l10n & high-contrast fixes")
    parser.add_argument("--audit", action="store_true", help="Run full brand, l10n & WCAG 2.2 audit")
    parser.add_argument("--changed-files", default=None, help="Optional newline-delimited list of changed/added relative file paths")
    parser.add_argument("--json-out", default="_dist/gbrowser-quality-gate.json", help="Combined JSON report path")
    parser.add_argument("--md-out", default="_dist/gbrowser-quality-gate.md", help="Combined Markdown report path")
    parser.add_argument("--fail-on-findings", action="store_true", help="Exit with code 1 if any blocking finding exists")
    args = parser.parse_args(argv)

    root = Path(args.root).resolve()

    if args.fix:
        run_deterministic_fixes(root)

    if not args.audit:
        return 0

    changed_files: set[str] | None = None
    changed_path: Path | None = None
    if args.changed_files:
        changed_path = Path(args.changed_files)
        if changed_path.is_file():
            changed_files = {
                ln.strip().replace("\\", "/")
                for ln in changed_path.read_text(encoding="utf-8").splitlines()
                if ln.strip()
            }

    brand_leaks = scan_brand_leaks(root, changed_files)
    l10n_blocking, l10n_coverage = check_turkish_l10n_completeness(root, changed_files)

    out_dir = Path(args.json_out).resolve().parent
    out_dir.mkdir(parents=True, exist_ok=True)
    full_a11y = run_a11y_scanner(root, out_dir / "a11y-full.json", out_dir / "a11y-full.md")
    delta_a11y = None
    if changed_path and changed_path.is_file() and changed_files:
        delta_a11y = run_a11y_scanner(
            root,
            out_dir / "a11y-delta.json",
            out_dir / "a11y-delta.md",
            files_from=changed_path,
        )

    total_blocking = len(brand_leaks) + len(l10n_blocking) + int(full_a11y.get("total_findings", 0))
    passed = total_blocking == 0

    report = {
        "passed": passed,
        "total_blocking_findings": total_blocking,
        "brand_leaks_count": len(brand_leaks),
        "brand_leaks": brand_leaks,
        "l10n_blocking_count": len(l10n_blocking),
        "l10n_blocking": l10n_blocking,
        "l10n_coverage": l10n_coverage,
        "a11y_full": full_a11y,
        "a11y_delta": delta_a11y,
    }

    Path(args.json_out).write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    md = [
        "# G-Browser Marka, Yerelleştirme ve WCAG 2.2 AA/AAA Kalite Kapısı Raporu",
        "",
        f"- **Genel Durum:** {'BAŞARILI (0 engelleyici bulgu)' if passed else f'ENGELLENDİ ({total_blocking} engelleyici bulgu)'}",
        f"- **Marka Sızıntısı (Floorp / Ablaze):** {len(brand_leaks)}",
        f"- **Türkçe (tr-TR) Çeviri Eksikliği (Değişen Alanlar):** {len(l10n_blocking)}",
        f"- **WCAG 2.2 AA/AAA + Ekran Okuyucu İhlali (Tüm Kod Tabanı):** {full_a11y.get('total_findings', 0)} ({full_a11y.get('total_files_scanned', 0)} dosya tarandı)",
    ]
    if delta_a11y is not None:
        md.append(
            f"- **WCAG 2.2 İhlali (Upstream Yeni/Değişen Dosyalar):** {delta_a11y.get('total_findings', 0)} ({delta_a11y.get('total_files_scanned', 0)} dosya tarandı)"
        )
    md.append("")

    if brand_leaks:
        md.append("## Marka Sızıntısı Bulguları")
        md.append("")
        for item in brand_leaks[:50]:
            md.append(f"- `{item['file']}:{item['line']}` — **{item['category']}**: {item['detail']}")
        md.append("")

    if l10n_blocking:
        md.append("## Yerelleştirme (tr-TR) Eksiklikleri")
        md.append("")
        for item in l10n_blocking:
            md.append(f"- `{item['file']}` — **{item['category']}**: {item['detail']}")
        md.append("")

    if full_a11y.get("top_files"):
        md.append("## WCAG 2.2 AA/AAA & Ekran Okuyucu İhlalleri")
        md.append("")
        for fentry in full_a11y["top_files"][:30]:
            md.append(f"### `{fentry['file']}` ({fentry['count']} bulgu)")
            for item in fentry["findings"][:20]:
                md.append(
                    f"- Satır `{item['line']}` — **{item['rule_id']} ({item['rule_name']})**: {item['desc']} (`{item['code']}`)"
                )
            md.append("")

    md.append("## Türkçe Yerelleştirme Kapsam Özeti")
    md.append("")
    for ns, stats in sorted(l10n_coverage.items()):
        md.append(
            f"- **`{ns}`**: {stats['tr_keys']}/{stats['en_keys']} anahtar (`{stats['missing_count']}` eksik)"
        )
    md.append("")

    Path(args.md_out).parent.mkdir(parents=True, exist_ok=True)
    Path(args.md_out).write_text("\n".join(md) + "\n", encoding="utf-8")

    print(
        f"[brand_l10n_gate] passed={passed} brand_leaks={len(brand_leaks)} "
        f"l10n_blocking={len(l10n_blocking)} a11y_findings={full_a11y.get('total_findings', 0)}"
    )
    if args.fail_on_findings and not passed:
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
