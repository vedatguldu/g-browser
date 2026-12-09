/* -*- indent-tabs-mode: nil; js-indent-level: 2 -*-
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

import type { DarkReaderTheme } from "#libs/vendor/darkreader/mod.ts";

export interface SmartDarkModeSnapshot {
  enabled: boolean;
  followSystem: boolean;
  disabledSites: string[];
  theme: DarkReaderTheme;
}

export const SMART_DARK_PREFS = {
  branch: "gbrowser.darkreader.",
  enabled: "gbrowser.darkreader.enabled",
  followSystem: "gbrowser.darkreader.followSystem",
  mode: "gbrowser.darkreader.mode",
  brightness: "gbrowser.darkreader.brightness",
  contrast: "gbrowser.darkreader.contrast",
  sepia: "gbrowser.darkreader.sepia",
  grayscale: "gbrowser.darkreader.grayscale",
  disabledSites: "gbrowser.darkreader.disabledSites",
} as const;

export function clampThemeInt(
  value: number,
  min: number,
  max: number,
  fallback: number,
): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function parseDisabledSitesList(raw: string): string[] {
  if (!raw || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return Array.from(
        new Set(
          parsed
            .filter((x): x is string => typeof x === "string")
            .map((x) => x.trim().toLowerCase())
            .filter(Boolean),
        ),
      );
    }
  } catch {
    // Ignore malformed JSON
  }
  return [];
}

export function isSiteExcluded(
  hostname: string,
  disabledSites: string[],
): boolean {
  const clean = hostname.trim().toLowerCase();
  if (!clean) return false;
  return disabledSites.some(
    (entry) => clean === entry || clean.endsWith(`.${entry}`),
  );
}

export function toggleSiteExclusion(
  hostname: string,
  disabledSites: string[],
): string[] {
  const clean = hostname.trim().toLowerCase();
  if (!clean) return [...disabledSites];
  if (isSiteExcluded(clean, disabledSites)) {
    return disabledSites.filter(
      (entry) => clean !== entry && !clean.endsWith(`.${entry}`),
    );
  }
  return Array.from(new Set([...disabledSites, clean]));
}

export function readSmartDarkModeSnapshot(): SmartDarkModeSnapshot {
  const getBool = (k: string, d: boolean) => {
    try {
      return Services.prefs.getBoolPref(k, d);
    } catch {
      return d;
    }
  };
  const getInt = (k: string, d: number) => {
    try {
      return Services.prefs.getIntPref(k, d);
    } catch {
      return d;
    }
  };
  const getStr = (k: string, d: string) => {
    try {
      return Services.prefs.getStringPref(k, d);
    } catch {
      return d;
    }
  };

  return {
    enabled: getBool(SMART_DARK_PREFS.enabled, false),
    followSystem: getBool(SMART_DARK_PREFS.followSystem, false),
    disabledSites: parseDisabledSitesList(
      getStr(SMART_DARK_PREFS.disabledSites, "[]"),
    ),
    theme: {
      mode: getInt(SMART_DARK_PREFS.mode, 1) === 0 ? 0 : 1,
      brightness: clampThemeInt(
        getInt(SMART_DARK_PREFS.brightness, 100),
        50,
        150,
        100,
      ),
      contrast: clampThemeInt(
        getInt(SMART_DARK_PREFS.contrast, 100),
        50,
        150,
        100,
      ),
      sepia: clampThemeInt(getInt(SMART_DARK_PREFS.sepia, 0), 0, 100, 0),
      grayscale: clampThemeInt(
        getInt(SMART_DARK_PREFS.grayscale, 0),
        0,
        100,
        0,
      ),
    },
  };
}

export function resetSmartDarkThemePrefs(): void {
  Services.prefs.setIntPref(SMART_DARK_PREFS.mode, 1);
  Services.prefs.setIntPref(SMART_DARK_PREFS.brightness, 100);
  Services.prefs.setIntPref(SMART_DARK_PREFS.contrast, 100);
  Services.prefs.setIntPref(SMART_DARK_PREFS.sepia, 0);
  Services.prefs.setIntPref(SMART_DARK_PREFS.grayscale, 0);
}

interface BrowsingContextNode {
  currentWindowGlobal?: {
    getActor?: (name: string) => {
      sendAsyncMessage?: (name: string, data: unknown) => void;
    };
  } | null;
  children?: BrowsingContextNode[];
}

function broadcastToContextTree(
  bc: BrowsingContextNode | null | undefined,
  snapshot: SmartDarkModeSnapshot,
): void {
  if (!bc) return;
  try {
    const actor = bc.currentWindowGlobal?.getActor?.("NRPageAssist");
    actor?.sendAsyncMessage?.("PageAssist:ApplyDarkReader", snapshot);
  } catch {
    // Actor only attaches to http/https frames
  }
  for (const child of bc.children ?? []) {
    broadcastToContextTree(child, snapshot);
  }
}

export function broadcastSmartDarkModeToAllTabs(): void {
  const snapshot = readSmartDarkModeSnapshot();
  try {
    const wins = Services.wm.getEnumerator("navigator:browser");
    while (wins.hasMoreElements()) {
      // deno-lint-ignore no-explicit-any
      const win = wins.getNext() as any;
      for (const browser of win?.gBrowser?.browsers ?? []) {
        broadcastToContextTree(browser?.browsingContext, snapshot);
      }
    }
  } catch {
    // Ignore window enumeration failure during shutdown
  }
}

export function getActiveTabHostname(): string {
  try {
    // deno-lint-ignore no-explicit-any
    const uri = (globalThis as any).gBrowser?.selectedBrowser?.currentURI;
    if (!uri || !/^https?$/i.test(uri.scheme ?? "")) return "";
    return String(uri.host ?? "").toLowerCase();
  } catch {
    return "";
  }
}
