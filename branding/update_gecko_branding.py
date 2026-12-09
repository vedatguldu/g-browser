#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Synchronizes Gecko-level branding and application identity files for G-Browser:
- application.ini (root & browser/)
- brand.properties (window title prefix/suffix, brand names)
- brand.dtd
- brand.ftl (Fluent localization)
- firefox-branding.js (clearing upstream Floorp welcome/override URLs)
- browserIcon.ftl
- updater.ini
Applies to _dist/package/floorp as well as installed paths (%LOCALAPPDATA%/Programs/G-Browser and Floorp).
"""

import os
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PACKAGE_DIR = ROOT / "_dist" / "package" / "floorp"


def _read_locked_runtime_version() -> tuple[str, str]:
    lock_path = ROOT / "floorp-runtime.lock.json"
    default_version, default_build_id = "161.0", "20261124142337"
    if not lock_path.is_file():
        return default_version, default_build_id
    try:
        data = json.loads(lock_path.read_text(encoding="utf-8"))
        for art in data.get("artifacts", []):
            if art.get("platform") == "windows" and art.get("architecture") == "x86_64":
                return (
                    str(art.get("version") or default_version),
                    str(art.get("buildId") or default_build_id),
                )
        artifacts = data.get("artifacts", [])
        if artifacts:
            return (
                str(artifacts[0].get("version") or default_version),
                str(artifacts[0].get("buildId") or default_build_id),
            )
    except Exception as exc:
        print(f"[branding] Warning: could not read floorp-runtime.lock.json ({exc}); using defaults.")
    return default_version, default_build_id


GECKO_VERSION, GECKO_BUILD_ID = _read_locked_runtime_version()

APPLICATION_INI_CONTENT = f"""; This file defines application identity for G-Browser.
[App]
Vendor=G-Browser
Name=G-Browser
RemotingName=gbrowser
CodeName=G-Browser
Version={GECKO_VERSION}
Profile=Floorp
BuildID={GECKO_BUILD_ID}
ID={{ec8030f7-c20a-464f-9b0e-13a3a9e97384}}

[Gecko]
MinVersion={GECKO_VERSION}
MaxVersion={GECKO_VERSION}

[XRE]
EnableProfileMigrator=1

[AppUpdate]
URL=https://%NORA_UPDATE_HOST%update.xml
"""

BRAND_PROPERTIES_CONTENT = """brandShorterName=G-Browser
brandShortName=G-Browser
brandFullName=G-Browser
vendorShortName=G-Browser
mainWindow.titlemodifier=G-Browser
mainWindow.titlemodifiermenuseparator= — 
mainWindow.titlepreface=
"""

BRAND_DTD_CONTENT = """<!-- This Source Code Form is subject to the terms of the Mozilla Public
   - License, v. 2.0. If a copy of the MPL was not distributed with this
   - file, You can obtain one at http://mozilla.org/MPL/2.0/. -->

<!ENTITY  brandShorterName      "G-Browser">
<!ENTITY  brandShortName        "G-Browser">
<!ENTITY  brandFullName         "G-Browser">
<!ENTITY  vendorShortName       "G-Browser">
<!ENTITY  trademarkInfo.part1   "G-Browser is developed by Vedat Güldü.">
<!ENTITY  mainWindow.titlemodifier "G-Browser">
<!ENTITY  mainWindow.titlemodifiermenuseparator " — ">
<!ENTITY  mainWindow.titlepreface "">
"""

BRAND_FTL_CONTENT = """-brand-shorter-name = G-Browser
-brand-short-name = G-Browser
-brand-shortcut-name = G-Browser
-brand-full-name = G-Browser
-brand-product-name = G-Browser
-vendor-short-name = G-Browser
trademarkInfo = G-Browser is developed by Vedat Güldü.
"""

UPDATER_INI_CONTENT = """; This file is in the UTF-8 encoding
[Strings]
Title=G-Browser Güncellemesi
Info=G-Browser güncellemeleri yüklüyor ve birkaç saniye içinde açılacak…
MozillaMaintenanceDescription=G-Browser güncelleme servisi güvenli ve hızlı sürüm güncellemeleri sağlar.

[PostUpdateWin]
ExeRelPath=uninstall\\helper.exe
ExeArg=/PostUpdate
"""

FIREFOX_BRANDING_JS_CONTENT = """/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

// G-Browser branding-specific preferences
pref("startup.homepage_override_url", "");
pref("startup.homepage_welcome_url", "");
pref("startup.homepage_welcome_url.additional", "");
pref("app.update.interval", 86400);
pref("app.update.promptWaitTime", 691200);
pref("app.update.url.manual", "https://github.com/vedatguldu/g-browser");
pref("app.update.url.details", "https://vedatguldu.github.io/g-browser/release-notes.html");
pref("app.releaseNotesURL", "https://vedatguldu.github.io/g-browser/release-notes.html");
pref("app.releaseNotesURL.aboutDialog", "https://vedatguldu.github.io/g-browser/release-notes.html");
pref("app.update.checkInstallTime.days", 63);
pref("app.update.badgeWaitTime", 345600);
pref("devtools.selfxss.count", 0);
"""


def apply_branding_to_directory(target_dir: Path):
    if not target_dir.exists():
        return

    # 1. application.ini (root & browser/)
    for sub in ["application.ini", "browser/application.ini"]:
        p = target_dir / sub
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(APPLICATION_INI_CONTENT, encoding="utf-8")

    # 2. brand.properties (en-US & tr)
    for sub in [
        "browser/chrome/en-US/locale/branding/brand.properties",
        "chrome/en-US/locale/branding/brand.properties",
        "browser/chrome/tr/locale/branding/brand.properties",
        "chrome/tr/locale/branding/brand.properties",
    ]:
        p = target_dir / sub
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(BRAND_PROPERTIES_CONTENT, encoding="utf-8")

    # 3. brand.dtd (en-US & tr)
    for sub in [
        "browser/chrome/en-US/locale/branding/brand.dtd",
        "chrome/en-US/locale/branding/brand.dtd",
        "browser/chrome/tr/locale/branding/brand.dtd",
        "chrome/tr/locale/branding/brand.dtd",
    ]:
        p = target_dir / sub
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(BRAND_DTD_CONTENT, encoding="utf-8")

    # 4. brand.ftl (en-US & tr)
    for sub in [
        "browser/localization/en-US/branding/brand.ftl",
        "localization/en-US/branding/brand.ftl",
        "browser/localization/tr/branding/brand.ftl",
        "localization/tr/branding/brand.ftl",
    ]:
        p = target_dir / sub
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(BRAND_FTL_CONTENT, encoding="utf-8")

    # 4.5. AppConstants.sys.mjs
    p_app_constants = target_dir / "modules" / "AppConstants.sys.mjs"
    if p_app_constants.exists():
        ac_text = p_app_constants.read_text(encoding="utf-8")
        if "Floorp Daylight" in ac_text or '"Floorp"' in ac_text:
            ac_text = (
                ac_text.replace("Floorp Daylight", "G-Browser")
                .replace('MOZ_APP_BASENAME: "Floorp"', 'MOZ_APP_BASENAME: "G-Browser"')
                .replace(
                    'MOZ_APP_DISPLAYNAME_DO_NOT_USE: "Floorp"',
                    'MOZ_APP_DISPLAYNAME_DO_NOT_USE: "G-Browser"',
                )
            )
            p_app_constants.write_text(ac_text, encoding="utf-8")

    # 5. updater.ini
    p_updater = target_dir / "updater.ini"
    p_updater.write_text(UPDATER_INI_CONTENT, encoding="utf-8")

    # 6. firefox-branding.js
    p_brand_js = target_dir / "browser" / "defaults" / "preferences" / "firefox-branding.js"
    p_brand_js.parent.mkdir(parents=True, exist_ok=True)
    p_brand_js.write_text(FIREFOX_BRANDING_JS_CONTENT, encoding="utf-8")

    # 7. browserIcon.ftl cleanup
    b_icon = target_dir / "browser" / "localization" / "en-US" / "browser" / "preferences" / "browserIcon.ftl"
    if b_icon.exists():
        content = b_icon.read_text(encoding="utf-8")
        content = content.replace("Floorp", "G-Browser").replace("G-Browserle", "Mor")
        b_icon.write_text(content, encoding="utf-8")

    # 8. chrome.manifest
    root_manifest = target_dir / "chrome.manifest"
    manifest_lines = [
        "manifest chrome/chrome.manifest",
        "manifest components/components.manifest",
        "manifest browser/chrome.manifest",
        "manifest noraneko-devdir/noraneko.manifest",
        "locale branding en-US browser/chrome/en-US/locale/branding/",
        "locale branding tr browser/chrome/tr/locale/branding/",
        "content branding browser/chrome/browser/content/branding/ contentaccessible=yes",
    ]
    root_manifest.write_text("\n".join(manifest_lines) + "\n", encoding="utf-8")

    # 9. browser.xhtml window title & appmenu branding
    p_browser_xhtml = target_dir / "browser" / "chrome" / "browser" / "content" / "browser" / "browser.xhtml"
    if p_browser_xhtml.exists():
        xhtml_content = p_browser_xhtml.read_text(encoding="utf-8")
        modified = False

        # Ensure titlemodifier is set on root window element
        if 'titlemodifier="G-Browser"' not in xhtml_content:
            xhtml_content = xhtml_content.replace(
                '<html id="main-window"',
                '<html id="main-window" titlemodifier="G-Browser" titlemenuseparator=" — " titlepreface=""',
                1
            )
            modified = True

        # Ensure PanelUI-menu-button has explicit G-Browser label and aria-label
        if 'id="PanelUI-menu-button"' in xhtml_content and 'aria-label="G-Browser Menüsü"' not in xhtml_content:
            xhtml_content = xhtml_content.replace(
                'id="PanelUI-menu-button" class="toolbarbutton-1" delegatesanchor="true" badged="true" consumeanchor="PanelUI-button" data-l10n-id="appmenu-menu-button-closed2"',
                'id="PanelUI-menu-button" class="toolbarbutton-1" delegatesanchor="true" badged="true" consumeanchor="PanelUI-button" data-l10n-id="appmenu-menu-button-closed2" aria-label="G-Browser Menüsü" label="G-Browser Menüsü" tooltiptext="Uygulama menüsünü aç"',
                1
            )
            modified = True

        # Ensure #aboutName explicitly defaults to G-Browser Hakkında
        if 'id="aboutName"' in xhtml_content and 'label="G-Browser Hakkında"' not in xhtml_content:
            xhtml_content = xhtml_content.replace(
                'id="aboutName"',
                'id="aboutName" label="G-Browser Hakkında"',
                1
            )
            modified = True

        if modified:
            p_browser_xhtml.write_text(xhtml_content, encoding="utf-8")
            print(f"  Patched browser.xhtml window title and menu attributes: {p_browser_xhtml}")

    # 5. Patch chrome/toolkit/content/global/buildconfig.html
    p_buildconfig = target_dir / "chrome" / "toolkit" / "content" / "global" / "buildconfig.html"
    if p_buildconfig.exists():
        bc_text = p_buildconfig.read_text(encoding="utf-8", errors="ignore")
        new_bc = (
            bc_text.replace("Floorp Daylight", "G-Browser")
            .replace("Ablaze Floorp", "G-Browser")
            .replace("Floorp", "G-Browser")
        )
        if new_bc != bc_text:
            p_buildconfig.write_text(new_bc, encoding="utf-8")
            print(f"  Patched buildconfig.html: {p_buildconfig}")

    # 6. Sanitize built JS/HTML assets inside noraneko-devdir
    devdir = target_dir / "noraneko-devdir"
    if devdir.exists():
        bundle_replacements = [
            ("Floorp Start", "G-Browser Start"),
            ("Floorp start", "G-Browser Start"),
            ("Floorp Hub", "G-Browser Hub"),
            ("floorp hub", "G-Browser Hub"),
            ("Floorp Daylight", "G-Browser"),
            ("Ablaze Floorp", "G-Browser"),
            ("Floorp Hakkında", "G-Browser Hakkında"),
            ("Floorp hakkında", "G-Browser Hakkında"),
            ("About Floorp", "About G-Browser"),
            ("Welcome to Floorp", "Welcome to G-Browser"),
            ("Floorp Notes", "G-Browser Notes"),
            ("Floorp-specific", "G-Browser-specific"),
            ("in Floorp", "in G-Browser"),
            ("Floorp 内の", "G-Browser 内の"),
        ]
        for asset_file in devdir.rglob("*"):
            if asset_file.is_file() and asset_file.suffix in (".js", ".mjs", ".html", ".json"):
                try:
                    txt = asset_file.read_text(encoding="utf-8")
                    orig = txt
                    for old_s, new_s in bundle_replacements:
                        txt = txt.replace(old_s, new_s)
                    if txt != orig:
                        asset_file.write_text(txt, encoding="utf-8")
                        print(f"  Sanitized built asset: {asset_file}")
                except Exception:
                    pass


def sanitize_profile_langpacks_and_caches():
    """Patches any installed langpack-*.xpi in user profiles and purges startupCache / ms-language-packs."""
    import shutil
    import zipfile

    profile_roots = [
        Path(os.path.expandvars(r"%LOCALAPPDATA%\Floorp\Profiles")),
        Path(os.path.expandvars(r"%LOCALAPPDATA%\G-Browser\Profiles")),
        Path(os.path.expandvars(r"%APPDATA%\Floorp\Profiles")),
        Path(os.path.expandvars(r"%APPDATA%\G-Browser\Profiles")),
    ]

    for root in profile_roots:
        if not root.exists():
            continue
        for profile_dir in root.iterdir():
            if not profile_dir.is_dir():
                continue

            # 1. Purge startupCache and ms-language-packs cache
            for cache_sub in ["startupCache", "settings/main/ms-language-packs"]:
                cache_path = profile_dir / cache_sub
                if cache_path.exists():
                    try:
                        shutil.rmtree(cache_path, ignore_errors=True)
                        print(f"  Purged cache: {cache_path}")
                    except Exception as e:
                        print(f"  Failed to purge {cache_path}: {e}")

            for extra in profile_dir.glob(".startup-*"):
                try:
                    extra.unlink(missing_ok=True)
                except Exception:
                    pass

            # 2. Patch any langpack-*.xpi inside extensions/
            ext_dir = profile_dir / "extensions"
            if ext_dir.exists():
                for xpi_path in ext_dir.glob("langpack-*.xpi"):
                    try:
                        tmp_xpi = xpi_path.with_suffix(".xpi.tmp")
                        patched_any = False
                        with zipfile.ZipFile(xpi_path, "r") as zin, zipfile.ZipFile(tmp_xpi, "w", zipfile.ZIP_DEFLATED) as zout:
                            for item in zin.infolist():
                                raw = zin.read(item.filename)
                                fname = item.filename
                                if fname.endswith("branding/brand.ftl"):
                                    raw = BRAND_FTL_CONTENT.encode("utf-8")
                                    patched_any = True
                                elif fname.endswith("branding/brand.properties"):
                                    raw = BRAND_PROPERTIES_CONTENT.encode("utf-8")
                                    patched_any = True
                                elif fname.endswith("branding/brand.dtd"):
                                    raw = BRAND_DTD_CONTENT.encode("utf-8")
                                    patched_any = True
                                elif fname.endswith("browser/menubar.ftl"):
                                    txt = raw.decode("utf-8", errors="ignore")
                                    txt = txt.replace("{ -brand-shorter-name } hakkında", "G-Browser Hakkında")
                                    txt = txt.replace("{ -brand-short-name } hakkında", "G-Browser Hakkında")
                                    txt = txt.replace("About { -brand-shorter-name }", "About G-Browser")
                                    txt = txt.replace("{ -brand-shorter-name }", "G-Browser")
                                    txt = txt.replace("{ -brand-short-name }", "G-Browser")
                                    txt = txt.replace("{ -brand-full-name }", "G-Browser")
                                    raw = txt.encode("utf-8")
                                    patched_any = True
                                elif fname.endswith(".ftl") or fname.endswith(".properties") or fname.endswith(".dtd"):
                                    txt = raw.decode("utf-8", errors="ignore")
                                    if "Firefox" in txt or "Floorp" in txt or "Ablaze" in txt:
                                        txt = (
                                            txt.replace("Ablaze Floorp", "G-Browser")
                                            .replace("Floorp", "G-Browser")
                                            .replace("Mozilla Firefox", "G-Browser")
                                        )
                                        raw = txt.encode("utf-8")
                                        patched_any = True
                                zout.writestr(item, raw)
                        if patched_any:
                            shutil.move(str(tmp_xpi), str(xpi_path))
                            print(f"  Sanitized langpack XPI: {xpi_path}")
                        else:
                            tmp_xpi.unlink(missing_ok=True)
                    except Exception as e:
                        print(f"  Warning: Could not patch {xpi_path}: {e}")


def patch_portable_omni_ja():
    """Ensures bin-portable/app/browser/omni.ja also has G-Browser branding if present."""
    import shutil
    import zipfile

    omni_path = ROOT / "bin-portable" / "app" / "browser" / "omni.ja"
    if not omni_path.exists() or not zipfile.is_zipfile(omni_path):
        return
    try:
        tmp_omni = omni_path.with_suffix(".ja.tmp")
        with zipfile.ZipFile(omni_path, "r") as zin, zipfile.ZipFile(tmp_omni, "w", zipfile.ZIP_STORED) as zout:
            for item in zin.infolist():
                raw = zin.read(item.filename)
                if item.filename == "localization/en-US/branding/brand.ftl":
                    raw = BRAND_FTL_CONTENT.encode("utf-8")
                elif item.filename == "chrome/en-US/locale/branding/brand.dtd":
                    raw = BRAND_DTD_CONTENT.encode("utf-8")
                elif item.filename == "chrome/en-US/locale/branding/brand.properties":
                    raw = BRAND_PROPERTIES_CONTENT.encode("utf-8")
                zout.writestr(item, raw)
        shutil.move(str(tmp_omni), str(omni_path))
        print(f"  Patched portable archive: {omni_path}")
    except Exception as e:
        print(f"  Note: Portable omni.ja skip: {e}")


def sync_gecko_branding():
    targets = [
        PACKAGE_DIR,
        Path(os.path.expandvars(r"%LOCALAPPDATA%\Programs\G-Browser")),
        Path(os.path.expandvars(r"%LOCALAPPDATA%\Programs\Floorp")),
    ]

    for t in targets:
        if t.exists():
            apply_branding_to_directory(t)
            print(f"  Branding synchronized: {t}")

    dist_noraneko = ROOT / "_dist" / "noraneko"
    if dist_noraneko.exists():
        bundle_replacements = [
            ("Floorp Start", "G-Browser Start"),
            ("Floorp start", "G-Browser Start"),
            ("Floorp Hub", "G-Browser Hub"),
            ("floorp hub", "G-Browser Hub"),
            ("Floorp Daylight", "G-Browser"),
            ("Ablaze Floorp", "G-Browser"),
            ("Floorp Hakkında", "G-Browser Hakkında"),
            ("Floorp hakkında", "G-Browser Hakkında"),
            ("About Floorp", "About G-Browser"),
            ("Welcome to Floorp", "Welcome to G-Browser"),
            ("Floorp Notes", "G-Browser Notes"),
            ("Floorp-specific", "G-Browser-specific"),
            ("in Floorp", "in G-Browser"),
            ("Floorp 内の", "G-Browser 内の"),
        ]
        for asset_file in dist_noraneko.rglob("*"):
            if asset_file.is_file() and asset_file.suffix in (".js", ".mjs", ".html", ".json"):
                try:
                    txt = asset_file.read_text(encoding="utf-8")
                    orig = txt
                    for old_s, new_s in bundle_replacements:
                        txt = txt.replace(old_s, new_s)
                    if txt != orig:
                        asset_file.write_text(txt, encoding="utf-8")
                        print(f"  Sanitized _dist/noraneko asset: {asset_file}")
                except Exception:
                    pass

    patch_portable_omni_ja()
    sanitize_profile_langpacks_and_caches()


if __name__ == "__main__":
    print("[branding] Synchronizing Gecko branding files across package, profiles, and installed directories...")
    sync_gecko_branding()
    print("[branding] Gecko branding sync completed.")

