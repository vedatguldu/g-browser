// SPDX-License-Identifier: MPL-2.0

export type UpdateType = "major" | "minor" | "patch" | null;

export type GBrowserUpdatePhase =
  | "idle"
  | "checking"
  | "upToDate"
  | "available"
  | "downloading"
  | "verifying"
  | "readyToRestart"
  | "restarting"
  | "checkFailed"
  | "downloadFailed";

export interface GBrowserUpdateState {
  phase: GBrowserUpdatePhase;
  currentVersion: string;
  availableVersion: string | null;
  releaseName: string | null;
  releaseNotesUrl: string | null;
  installerUrl: string | null;
  installerName: string | null;
  installerSize: number;
  sha256Url: string | null;
  expectedSha256: string | null;
  downloadedBytes: number;
  totalBytes: number;
  percent: number;
  stagedInstallerPath: string | null;
  lastCheckedAt: string | null;
  publishedAt: string | null;
  errorMessage: string | null;
  canAutoInstall: boolean;
  autoCheck: boolean;
  autoDownload: boolean;
}

export interface ParsedGitHubRelease {
  version: string;
  name: string;
  targetCommitish: string;
  detailsURL: string;
  publishedAt: string | null;
  installerUrl: string | null;
  installerName: string | null;
  installerSize: number;
  sha256Url: string | null;
}

export const G_BROWSER_RELEASES_API =
  "https://api.github.com/repos/vedatguldu/g-browser/releases/latest";

export const G_BROWSER_RELEASES_PAGE =
  "https://github.com/vedatguldu/g-browser/releases";

export const G_BROWSER_RELEASE_NOTES_PAGE =
  "https://vedatguldu.github.io/g-browser/release-notes.html";

const TRUSTED_DOWNLOAD_HOSTS = new Set([
  "github.com",
  "api.github.com",
  "objects.githubusercontent.com",
  "release-assets.githubusercontent.com",
  "github-releases.githubusercontent.com",
]);

/**
 * Parse a SemVer-like string (with optional leading "v") into major/minor/patch.
 */
export function parseVersion(version: string): {
  major: number;
  minor: number;
  patch: number;
} | null {
  if (!version) return null;
  const normalized = version.trim().replace(/^v/i, "");
  const match = normalized.match(/^(\d+)\.(\d+)(?:\.(\d+))?/);
  if (!match) return null;
  return {
    major: parseInt(match[1], 10),
    minor: parseInt(match[2], 10),
    patch: parseInt(match[3] ?? "0", 10),
  };
}

/**
 * Compare two version strings:
 *  1 if newVersion > oldVersion (upgrade)
 *  0 if equal
 * -1 if newVersion < oldVersion (downgrade)
 */
export function compareVersions(
  oldVersion: string,
  newVersion: string,
): number {
  const oldParsed = parseVersion(oldVersion);
  const newParsed = parseVersion(newVersion);

  if (!oldParsed || !newParsed) return 0;

  if (newParsed.major !== oldParsed.major) {
    return newParsed.major > oldParsed.major ? 1 : -1;
  }
  if (newParsed.minor !== oldParsed.minor) {
    return newParsed.minor > oldParsed.minor ? 1 : -1;
  }
  if (newParsed.patch !== oldParsed.patch) {
    return newParsed.patch > oldParsed.patch ? 1 : -1;
  }

  return 0;
}

/**
 * Classify upgrade magnitude; returns null when not strictly newer.
 */
export function getUpdateType(
  oldVersion: string,
  newVersion: string,
): UpdateType {
  if (compareVersions(oldVersion, newVersion) !== 1) return null;
  const oldParsed = parseVersion(oldVersion);
  const newParsed = parseVersion(newVersion);
  if (!oldParsed || !newParsed) return null;

  if (newParsed.major > oldParsed.major) return "major";
  if (newParsed.minor > oldParsed.minor) return "minor";
  if (newParsed.patch > oldParsed.patch) return "patch";
  return null;
}

/**
 * Enforce HTTPS and official G-Browser GitHub release origins before downloading
 * or fetching checksums.
 */
export function isTrustedUpdateUrl(rawUrl: string): boolean {
  if (!rawUrl || typeof rawUrl !== "string") return false;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (!TRUSTED_DOWNLOAD_HOSTS.has(host)) return false;
    if (host === "github.com") {
      return parsed.pathname.startsWith("/vedatguldu/g-browser/releases/");
    }
    if (host === "api.github.com") {
      return parsed.pathname.startsWith("/repos/vedatguldu/g-browser/releases");
    }
    return true;
  } catch {
    return false;
  }
}

interface RawGitHubAsset {
  name?: unknown;
  size?: unknown;
  browser_download_url?: unknown;
}

interface RawGitHubRelease {
  tag_name?: unknown;
  name?: unknown;
  draft?: unknown;
  prerelease?: unknown;
  target_commitish?: unknown;
  html_url?: unknown;
  published_at?: unknown;
  assets?: unknown;
}

/**
 * Validate and extract trusted installer & SHA256SUMS metadata from a GitHub
 * Releases API response.
 */
export function parseGitHubReleasePayload(
  payload: unknown,
): ParsedGitHubRelease | null {
  if (!payload || typeof payload !== "object") return null;
  const release = payload as RawGitHubRelease;

  if (release.draft === true || release.prerelease === true) {
    return null;
  }
  if (typeof release.tag_name !== "string" || !release.tag_name.trim()) {
    return null;
  }

  const version = release.tag_name.trim().replace(/^v/i, "");
  if (!parseVersion(version)) {
    return null;
  }

  const assets = Array.isArray(release.assets)
    ? (release.assets as RawGitHubAsset[])
    : [];

  const installerAsset =
    assets.find(
      (a) =>
        typeof a.name === "string" &&
        a.name.toLowerCase() === "g-browser-setup-x64.exe",
    ) ??
    assets.find(
      (a) =>
        typeof a.name === "string" &&
        (a.name.toLowerCase().endsWith(".exe") ||
          a.name.toLowerCase().includes("setup")),
    );

  const sha256Asset = assets.find(
    (a) =>
      typeof a.name === "string" &&
      a.name.toUpperCase() === "SHA256SUMS.TXT",
  );

  const rawInstallerUrl =
    typeof installerAsset?.browser_download_url === "string"
      ? installerAsset.browser_download_url
      : null;
  const installerUrl =
    rawInstallerUrl && isTrustedUpdateUrl(rawInstallerUrl)
      ? rawInstallerUrl
      : null;

  const rawSha256Url =
    typeof sha256Asset?.browser_download_url === "string"
      ? sha256Asset.browser_download_url
      : null;
  const sha256Url =
    rawSha256Url && isTrustedUpdateUrl(rawSha256Url) ? rawSha256Url : null;

  const rawHtmlUrl =
    typeof release.html_url === "string" && isTrustedUpdateUrl(release.html_url)
      ? release.html_url
      : G_BROWSER_RELEASES_PAGE;

  return {
    version,
    name:
      typeof release.name === "string" && release.name.trim()
        ? release.name.trim()
        : `G-Browser v${version}`,
    targetCommitish:
      typeof release.target_commitish === "string"
        ? release.target_commitish
        : "",
    detailsURL: rawHtmlUrl,
    publishedAt:
      typeof release.published_at === "string" ? release.published_at : null,
    installerUrl,
    installerName:
      typeof installerAsset?.name === "string" ? installerAsset.name : null,
    installerSize:
      typeof installerAsset?.size === "number" &&
      Number.isFinite(installerAsset.size) &&
      installerAsset.size >= 0
        ? installerAsset.size
        : 0,
    sha256Url,
  };
}

/**
 * Parse a standard SHA256SUMS.txt file and extract the lowercase 64-hex digest
 * matching `targetFileName` (case-insensitive basename match).
 */
export function parseSha256Sums(
  content: string,
  targetFileName: string,
): string | null {
  if (!content || !targetFileName) return null;
  const expectedBase = targetFileName.trim().toLowerCase();
  const lines = content.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const match = line.match(/^([a-fA-F0-9]{64})\s+\*?(.+)$/);
    if (!match) continue;
    const digest = match[1].toLowerCase();
    const fileEntry = match[2].trim().replace(/^\.\//, "");
    const baseName = fileEntry.split(/[\\/]/).pop()?.toLowerCase() ?? "";
    if (baseName === expectedBase) {
      return digest;
    }
  }

  return null;
}

/**
 * Format byte sizes for progress labels (e.g. "42.5 MB").
 */
export function formatUpdateBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/**
 * Build a clean initial update state snapshot.
 */
export function createInitialUpdateState(
  currentVersion: string,
  options: {
    canAutoInstall: boolean;
    autoCheck: boolean;
    autoDownload: boolean;
  },
): GBrowserUpdateState {
  return {
    phase: "idle",
    currentVersion,
    availableVersion: null,
    releaseName: null,
    releaseNotesUrl: G_BROWSER_RELEASE_NOTES_PAGE,
    installerUrl: null,
    installerName: null,
    installerSize: 0,
    sha256Url: null,
    expectedSha256: null,
    downloadedBytes: 0,
    totalBytes: 0,
    percent: 0,
    stagedInstallerPath: null,
    lastCheckedAt: null,
    publishedAt: null,
    errorMessage: null,
    canAutoInstall: options.canAutoInstall,
    autoCheck: options.autoCheck,
    autoDownload: options.autoDownload,
  };
}
