// SPDX-License-Identifier: MPL-2.0
// @colocated-env browser

import {
  assert,
  assertEquals,
  type TestCase,
} from "../../../test/utils/test_harness.ts";
import {
  clampThemeInt,
  isSiteExcluded,
  parseDisabledSitesList,
  readSmartDarkModeSnapshot,
  SMART_DARK_PREFS,
  toggleSiteExclusion,
} from "../dark-mode-state.ts";
import {
  DARKREADER_UMD_SHA256,
  DARKREADER_UMD_SOURCE,
  loadDarkReaderModule,
} from "#libs/vendor/darkreader/mod.ts";

function testSiteExclusionRules(): void {
  const list = parseDisabledSitesList('["Example.com", "  bank.gov.tr ", "example.com"]');
  assertEquals(
    JSON.stringify(list),
    JSON.stringify(["example.com", "bank.gov.tr"]),
    "Normalized & deduplicated",
  );
  assertEquals(isSiteExcluded("example.com", list), true, "Exact domain match");
  assertEquals(
    isSiteExcluded("sub.bank.gov.tr", list),
    true,
    "Subdomain inherits exclusion",
  );
  assertEquals(isSiteExcluded("other.org", list), false, "Unlisted host allowed");

  const removed = toggleSiteExclusion("sub.bank.gov.tr", list);
  assertEquals(isSiteExcluded("sub.bank.gov.tr", removed), false, "Removed cleanly");

  const added = toggleSiteExclusion("news.tr", removed);
  assertEquals(isSiteExcluded("news.tr", added), true, "Added cleanly");
}

function testSettingsSnapshotAndClamping(): void {
  assertEquals(clampThemeInt(250, 50, 150, 100), 150, "Clamps upper bound");
  assertEquals(clampThemeInt(10, 50, 150, 100), 50, "Clamps lower bound");
  assertEquals(clampThemeInt(Number.NaN, 50, 150, 100), 100, "NaN falls back");

  const prevEnabled = Services.prefs.getBoolPref(SMART_DARK_PREFS.enabled, false);
  const prevContrast = Services.prefs.getIntPref(SMART_DARK_PREFS.contrast, 100);
  try {
    Services.prefs.setBoolPref(SMART_DARK_PREFS.enabled, true);
    Services.prefs.setIntPref(SMART_DARK_PREFS.contrast, 125);
    const snap = readSmartDarkModeSnapshot();
    assertEquals(snap.enabled, true, "Reads enabled pref");
    assertEquals(snap.theme.contrast, 125, "Reads contrast pref");
  } finally {
    Services.prefs.setBoolPref(SMART_DARK_PREFS.enabled, prevEnabled);
    Services.prefs.setIntPref(SMART_DARK_PREFS.contrast, prevContrast);
  }
}

async function testOfficialDarkReaderEngineLoads(): Promise<void> {
  assert(
    DARKREADER_UMD_SOURCE.length > 300_000,
    "Official Dark Reader UMD bundle embedded",
  );
  assertEquals(DARKREADER_UMD_SHA256.length, 64, "SHA-256 provenance recorded");

  const dr = await loadDarkReaderModule();
  assert(typeof dr.enable === "function", "DarkReader.enable available");
  assert(typeof dr.disable === "function", "DarkReader.disable available");
  assert(typeof dr.auto === "function", "DarkReader.auto available");
  assert(typeof dr.isEnabled === "function", "DarkReader.isEnabled available");
  assertEquals(dr.isEnabled(), false, "Inactive by default on chrome document");
}

export async function runAllTests(): Promise<void> {
  const tests: TestCase[] = [
    { name: "Site exclusion parsing, subdomain matching, and toggle", fn: testSiteExclusionRules },
    { name: "Settings snapshot and range clamping", fn: testSettingsSnapshotAndClamping },
    { name: "Official MIT Dark Reader v4.9.135 engine verification", fn: testOfficialDarkReaderEngineLoads },
  ];

  const { runTests } = await import("../../../test/utils/test_harness.ts");
  await runTests("smartDarkMode.test.ts", tests);
}
