#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Unit tests verifying G-Browser release, brand, l10n, and WCAG quality gates fail closed."""

import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools" / "gbrowser-release"))

import brand_l10n_gate
import update_release_notes


class TestBrandAndA11yGate(unittest.TestCase):
    def test_brand_leak_in_locale_fails_gate(self):
        with tempfile.TemporaryDirectory() as tmp:
            t = Path(tmp)
            (t / "i18n" / "tr-TR").mkdir(parents=True)
            (t / "i18n" / "en-US").mkdir(parents=True)
            (t / "i18n" / "en-US" / "browser-chrome.json").write_text(
                json.dumps({"hello": "Welcome to G-Browser"}), encoding="utf-8"
            )
            (t / "i18n" / "tr-TR" / "browser-chrome.json").write_text(
                json.dumps({"hello": "Floorp tarayıcısına hoş geldiniz"}), encoding="utf-8"
            )
            leaks = brand_l10n_gate.scan_brand_leaks(t)
            self.assertEqual(len(leaks), 1)
            self.assertIn("Floorp", leaks[0]["detail"])

    def test_missing_turkish_key_in_changed_namespace_blocks(self):
        with tempfile.TemporaryDirectory() as tmp:
            t = Path(tmp)
            (t / "i18n" / "tr-TR").mkdir(parents=True)
            (t / "i18n" / "en-US").mkdir(parents=True)
            (t / "i18n" / "en-US" / "browser-chrome.json").write_text(
                json.dumps({"ok": "OK", "newFeature": "New Feature"}), encoding="utf-8"
            )
            (t / "i18n" / "tr-TR" / "browser-chrome.json").write_text(
                json.dumps({"ok": "Tamam"}), encoding="utf-8"
            )
            blocking, coverage = brand_l10n_gate.check_turkish_l10n_completeness(
                t, {"i18n/en-US/browser-chrome.json"}
            )
            self.assertEqual(len(blocking), 1)
            self.assertIn("newFeature", blocking[0]["detail"])
            self.assertEqual(coverage["i18n/browser-chrome"]["missing_count"], 1)

    def test_semver_bump_and_release_notes_generation(self):
        self.assertEqual(update_release_notes.bump_patch("12.20.1"), "12.20.2")
        md = update_release_notes.build_release_markdown(
            "12.20.2",
            "161.0",
            "daily-1188",
            {"areas": {"chrome/workspaces": {"added": ["a.ts"], "modified": ["b.ts"]}}, "recent_commits": ["abc1234 feat: demo"]},
        )
        self.assertIn("G-Browser v12.20.2", md)
        self.assertIn("Firefox 161.0", md)
        self.assertIn("chrome/workspaces", md)
        self.assertIn("WCAG 2.2 AA/AAA", md)


if __name__ == "__main__":
    unittest.main()
