/* -*- indent-tabs-mode: nil; js-indent-level: 2 -*-
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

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
