/* -*- indent-tabs-mode: nil; js-indent-level: 2 -*-
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

import type { DarkReaderTheme } from "../../../../libs/vendor/darkreader/mod.ts";

export interface DarkReaderSettingsSnapshot {
  enabled: boolean;
  followSystem: boolean;
  disabledSites: string[];
  theme: DarkReaderTheme;
}

export const DARKREADER_PREFS = {
  enabled: "gbrowser.darkreader.enabled",
  followSystem: "gbrowser.darkreader.followSystem",
  mode: "gbrowser.darkreader.mode",
  brightness: "gbrowser.darkreader.brightness",
  contrast: "gbrowser.darkreader.contrast",
  sepia: "gbrowser.darkreader.sepia",
  grayscale: "gbrowser.darkreader.grayscale",
  disabledSites: "gbrowser.darkreader.disabledSites",
} as const;

export function parseDisabledSites(raw: string): string[] {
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
    // Ignore malformed user pref JSON
  }
  return [];
}

export function isHostDisabled(
  hostname: string,
  disabledSites: string[],
): boolean {
  const clean = hostname.trim().toLowerCase();
  if (!clean) return false;
  return disabledSites.some(
    (entry) => clean === entry || clean.endsWith(`.${entry}`),
  );
}

export function readDarkReaderSettings(): DarkReaderSettingsSnapshot {
  const clamp = (val: number, min: number, max: number, fallback: number) =>
    Number.isFinite(val) ? Math.max(min, Math.min(max, val)) : fallback;

  const enabled = Services.prefs.getBoolPref(DARKREADER_PREFS.enabled, false);
  const followSystem = Services.prefs.getBoolPref(
    DARKREADER_PREFS.followSystem,
    false,
  );
  const modeRaw = Services.prefs.getIntPref(DARKREADER_PREFS.mode, 1);
  const brightness = clamp(
    Services.prefs.getIntPref(DARKREADER_PREFS.brightness, 100),
    50,
    150,
    100,
  );
  const contrast = clamp(
    Services.prefs.getIntPref(DARKREADER_PREFS.contrast, 100),
    50,
    150,
    100,
  );
  const sepia = clamp(
    Services.prefs.getIntPref(DARKREADER_PREFS.sepia, 0),
    0,
    100,
    0,
  );
  const grayscale = clamp(
    Services.prefs.getIntPref(DARKREADER_PREFS.grayscale, 0),
    0,
    100,
    0,
  );
  const disabledSites = parseDisabledSites(
    Services.prefs.getStringPref(DARKREADER_PREFS.disabledSites, "[]"),
  );

  return {
    enabled,
    followSystem,
    disabledSites,
    theme: {
      mode: modeRaw === 0 ? 0 : 1,
      brightness,
      contrast,
      sepia,
      grayscale,
    },
  };
}

export class NRPageAssistParent extends JSWindowActorParent {
  async receiveMessage(message: {
    name: string;
    data?: Record<string, unknown>;
  }): Promise<unknown> {
    switch (message.name) {
      case "PageAssist:GetDarkReaderSettings": {
        return readDarkReaderSettings();
      }
      case "PageAssist:FetchCss": {
        const url = String(message.data?.url ?? "");
        if (!/^https?:\/\//i.test(url)) {
          return { ok: false, text: "" };
        }
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 8000);
          try {
            const res = await fetch(url, {
              credentials: "omit",
              signal: controller.signal,
            });
            if (!res.ok) {
              return { ok: false, text: "" };
            }
            const text = await res.text();
            return { ok: true, text };
          } finally {
            clearTimeout(timer);
          }
        } catch {
          return { ok: false, text: "" };
        }
      }
      default:
        return null;
    }
  }
}
