#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Update brand names and titles across all internal browser pages:
- pages-welcome, pages-settings, pages-newtab, pages-notes, pages-aboutDialog
- All 29 locale JSON files with proper Turkish case/suffix inflection
- i18n initialization files (productName: "G-Browser")
- HTML index titles
"""

import os
import re
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

TURKISH_REPLACEMENTS = [
    ("Floorp'un", "G-Browser'ın"),
    ("Floorp’un", "G-Browser'ın"),
    ("Floorp'u", "G-Browser'ı"),
    ("Floorp’u", "G-Browser'ı"),
    ("Floorp'a", "G-Browser'a"),
    ("Floorp’a", "G-Browser'a"),
    ("Floorp'ta", "G-Browser'da"),
    ("Floorp’ta", "G-Browser'da"),
    ("Floorp'tan", "G-Browser'dan"),
    ("Floorp’tan", "G-Browser'dan"),
    ("Floorp'la", "G-Browser'la"),
    ("Floorp’la", "G-Browser'la"),
    ("blog.floorp.app", "blog.gbrowser.app"),
    ("docs.floorp.app", "docs.gbrowser.app"),
    ("floorp.app", "gbrowser.app"),
    ("Floorp", "G-Browser"),
    ("Ablaze Hesabı", "G-Browser Hesabı"),
    ("Ablaze Hesabını", "G-Browser Hesabını"),
    ("Ablaze Hesabına", "G-Browser Hesabına"),
    ("Ablaze Hesabında", "G-Browser Hesabında"),
    ("Ablaze Hesabından", "G-Browser Hesabından"),
    ("Ablaze'in", "G-Browser'ın"),
    ("Ablaze'ın", "G-Browser'ın"),
    ("Ablaze'i", "G-Browser'ı"),
    ("Ablaze'e", "G-Browser'a"),
    ("Ablaze'de", "G-Browser'da"),
    ("Ablaze", "G-Browser"),
    ("Japonya'da geliştirilen bir tarayıcıdır. Web'i geliştirmek için Ablaze altında Firefox üzerine inşa edilmiştir.", "Kullanıcı gizliliğini ve yüksek performansı merkezine alan modern, güvenli ve bağımsız bir web tarayıcısıdır."),
    ("Japonya'da geliştirilen bir tarayıcıdır. Web'i geliştirmek için G-Browser altında Firefox üzerine inşa edilmiştir.", "Kullanıcı gizliliğini ve yüksek performansı merkezine alan modern, güvenli ve bağımsız bir web tarayıcısıdır."),
    ("Finansmanımız ve bu ayar hakkında bilgi edinin (Japonca)", "G-Browser sürüm güncellemeleri ve tercihler hakkında bilgi edinin"),
    ("Reklam gelirleri Floorp'un kesintisiz geliştirilmesini ve sunucu maliyetlerini destekler. Sürüm notlarının nasıl açılacağını ve engelleyicilerin Floorp blogunda nasıl davranacağını seçebilirsiniz.", "G-Browser bağımsız ve açık kaynaklı bir web tarayıcısıdır. Güncellemelerden sonra sürüm notlarının ve bildirimlerin nasıl görüntüleneceğini belirleyebilirsiniz."),
    ("Reklam gelirleri G-Browser'ın kesintisiz geliştirilmesini ve sunucu maliyetlerini destekler. Sürüm notlarının nasıl açılacağını ve engelleyicilerin G-Browser blogunda nasıl davranacağını seçebilirsiniz.", "G-Browser bağımsız ve açık kaynaklı bir web tarayıcısıdır. Güncellemelerden sonra sürüm notlarının ve bildirimlerin nasıl görüntüleneceğini belirleyebilirsiniz."),
    ("Floorp'u desteklemek için reklamlara izin ver", "Sürüm notlarını web sayfasında aç"),
    ("G-Browser'ı desteklemek için reklamlara izin ver", "Sürüm notlarını web sayfasında aç"),
    ("Floorp blogunda uBlock Origin, AdGuard, Adblock Plus, AdBlock ve Ghostery filtrelerini devre dışı bırakır.", "Sürüm notları sayfasını varsayılan web sayfası tercihleri ile açar."),
    ("G-Browser blogunda uBlock Origin, AdGuard, Adblock Plus, AdBlock ve Ghostery filtrelerini devre dışı bırakır.", "Sürüm notları sayfasını varsayılan web sayfası tercihleri ile açar."),
    ("Reklamlara izin verildiğindeki kapsam", "Sürüm notları sayfası kapsamı"),
]

GENERAL_REPLACEMENTS = [
    ("Floorp's", "G-Browser's"),
    ("Floorp’s", "G-Browser’s"),
    ("blog.floorp.app", "blog.gbrowser.app"),
    ("docs.floorp.app", "docs.gbrowser.app"),
    ("floorp.app", "gbrowser.app"),
    ("Floorp", "G-Browser"),
    ("Ablaze Account", "G-Browser Account"),
    ("Ablaze's", "G-Browser's"),
    ("Ablaze", "G-Browser"),
    ("is a browser developed in Japan. It's built on Firefox under Ablaze to improve the web.", "is a modern, high-performance web browser designed for privacy and productivity."),
    ("is a browser developed in Japan. It's built on Firefox under G-Browser to improve the web.", "is a modern, high-performance web browser designed for privacy and productivity."),
    ("Read about our funding and this setting (Japanese)", "Learn more about G-Browser release updates and preferences"),
]


def _replace_in_json_values(obj, replacements):
    if isinstance(obj, str):
        val = obj
        for src, dst in replacements:
            val = val.replace(src, dst)
        return val
    if isinstance(obj, list):
        return [_replace_in_json_values(item, replacements) for item in obj]
    if isinstance(obj, dict):
        return {k: _replace_in_json_values(v, replacements) for k, v in obj.items()}
    return obj


def update_json_file(file_path: Path):
    with open(file_path, "r", encoding="utf-8") as f:
        text = f.read()

    is_tr = file_path.stem == "tr-TR" or file_path.parent.name == "tr-TR"
    replacements = TURKISH_REPLACEMENTS if is_tr else GENERAL_REPLACEMENTS

    try:
        parsed = json.loads(text)
    except Exception as e:
        print(f"Error parsing JSON in {file_path}: {e}")
        return False

    updated_obj = _replace_in_json_values(parsed, replacements)
    if updated_obj != parsed:
        with open(file_path, "w", encoding="utf-8") as f:
            json.dump(updated_obj, f, ensure_ascii=False, indent=2)
            f.write("\n")
        return True
    return False


def update_all_locales():
    locales_dirs = list((ROOT / "browser-features").glob("pages-*/src/lib/i18n/locales"))
    chrome_i18n_root = ROOT / "i18n"
    updated_count = 0
    total_count = 0

    for ldir in locales_dirs:
        for json_file in sorted(ldir.glob("*.json")):
            total_count += 1
            if update_json_file(json_file):
                updated_count += 1

    if chrome_i18n_root.is_dir():
        for json_file in sorted(chrome_i18n_root.glob("*/*.json")):
            total_count += 1
            if update_json_file(json_file):
                updated_count += 1

    print(f"Updated {updated_count} of {total_count} locale JSON files across internal pages and chrome i18n.")


def update_i18n_ts_files():
    i18n_files = [
        ROOT / "browser-features" / "pages-settings" / "src" / "lib" / "i18n" / "i18n.ts",
        ROOT / "browser-features" / "pages-welcome" / "src" / "lib" / "i18n" / "i18n.ts",
        ROOT / "browser-features" / "pages-newtab" / "src" / "lib" / "i18n" / "i18n.ts",
    ]
    for fp in i18n_files:
        if fp.is_file():
            content = fp.read_text(encoding="utf-8")
            if 'productName: "Floorp"' in content:
                content = content.replace('productName: "Floorp"', 'productName: "G-Browser"')
                fp.write_text(content, encoding="utf-8")
                print(f"Updated productName in {fp.relative_to(ROOT)}")


def update_html_titles():
    html_files = list((ROOT / "browser-features").glob("pages-*/index.html"))
    about_html = ROOT / "browser-features" / "pages-aboutDialog" / "public" / "aboutDialog.html"
    if about_html.is_file():
        html_files.append(about_html)
    for fp in sorted(html_files):
        content = fp.read_text(encoding="utf-8")
        updated = re.sub(
            r"(<title[^>]*>)(.*?)(</title>)",
            lambda m: m.group(1)
            + m.group(2).replace("Ablaze Floorp", "G-Browser").replace("Floorp", "G-Browser").replace("Ablaze", "G-Browser")
            + m.group(3),
            content,
            flags=re.IGNORECASE | re.DOTALL,
        )
        if updated != content:
            fp.write_text(updated, encoding="utf-8")
            print(f"Updated HTML title in {fp.relative_to(ROOT)}")


def update_welcome_components():
    whatsnew = ROOT / "browser-features" / "pages-welcome" / "src" / "app" / "whatsnew" / "page.tsx"
    if whatsnew.is_file():
        content = whatsnew.read_text(encoding="utf-8")
        content = content.replace('defaultValue: "Floorp – What\'s New"', 'defaultValue: "G-Browser – What\'s New"')
        content = content.replace("https://github.com/Floorp-Projects/Floorp", "https://github.com/vedatguldu/g-browser")
        whatsnew.write_text(content, encoding="utf-8")
        print("Updated whatsnew component.")

    finish = ROOT / "browser-features" / "pages-welcome" / "src" / "app" / "finish" / "page.tsx"
    if finish.is_file():
        content = finish.read_text(encoding="utf-8")
        content = content.replace("https://github.com/Floorp-Projects/Floorp", "https://github.com/vedatguldu/g-browser")
        finish.write_text(content, encoding="utf-8")
        print("Updated finish component.")


if __name__ == "__main__":
    update_all_locales()
    update_i18n_ts_files()
    update_html_titles()
    update_welcome_components()
