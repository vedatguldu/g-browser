/**
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import {
  compareVersions,
  createInitialUpdateState,
  G_BROWSER_RELEASES_API,
  G_BROWSER_RELEASES_PAGE,
  type GBrowserUpdateState,
  getUpdateType,
  isTrustedUpdateUrl,
  parseGitHubReleasePayload,
  parseSha256Sums,
  type UpdateType,
} from "../common/update-utils.ts";

export { G_BROWSER_RELEASES_API };
export type { GBrowserUpdateState, UpdateType };

const { NoranekoConstants } = ChromeUtils.importESModule(
  "resource://noraneko/modules/NoranekoConstants.sys.mjs",
);

const { setTimeout, clearTimeout } = ChromeUtils.importESModule(
  "resource://gre/modules/Timer.sys.mjs",
);

const PREF_OLD_VERSION2 = "floorp.startup.oldVersion2";
// Legacy preference from older Floorp versions (pre-version2 system)
const PREF_OLD_VERSION_LEGACY = "floorp.startup.oldVersion";

export const PREF_AUTO_CHECK = "gbrowser.update.autoCheck";
export const PREF_AUTO_DOWNLOAD = "gbrowser.update.autoDownload";
export const UPDATE_STATE_OBSERVER_TOPIC = "gbrowser-update-state-changed";

const STARTUP_CHECK_DELAY_MS = 45_000;
const PERIODIC_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 hours
const PROGRESS_EMIT_INTERVAL_MS = 250;

export interface UpdateInfo {
  isFirstRun: boolean;
  isUpdated: boolean;
  updateType: UpdateType;
  oldVersion: string | null;
  newVersion: string;
}

export interface RemoteUpdateInfo {
  appVersion: string;
  appVersion2: string;
  buildID: string;
  buildID2: string;
  displayVersion: string;
  detailsURL: string;
  patchURL: string;
  patchSize: number;
  patchType: string;
  patchHashFunction: string;
  patchHashValue: string;
  updateType: string; // "major" or "minor" from XML
  installerName?: string | null;
  sha256Url?: string | null;
  publishedAt?: string | null;
}

export interface Version2UpdateStatus {
  hasUpdate: boolean;
  updateType: UpdateType;
  localVersion2: string;
  localBuildID2: string;
  remoteVersion2: string | null;
  remoteBuildID2: string | null;
  detailsURL: string | null;
}

function getLocalVersion(): string {
  const raw = String(NoranekoConstants.version2 ?? "").trim();
  if (raw && raw !== "undefined") return raw;
  return String(Services.appinfo?.version ?? "0.0.0");
}

function isWindowsPlatform(): boolean {
  try {
    return Services.appinfo?.OS === "WINNT";
  } catch {
    return false;
  }
}

function isAutomationOrTestSession(): boolean {
  try {
    if (typeof Cu !== "undefined" && (Cu as { isInAutomation?: boolean }).isInAutomation) {
      return true;
    }
    if (Services.prefs.getStringPref("nora.test.runId", "") !== "") {
      return true;
    }
    if (Services.env?.exists?.("CI") || Services.env?.exists?.("MOZ_AUTOMATION")) {
      return true;
    }
  } catch (error) {
    console.debug("[NoranekoUpdateChecker] Automation check fallback:", error);
  }
  return false;
}

/**
 * Fetch and parse release update info from official G-Browser GitHub Releases.
 */
export async function fetchRemoteUpdateInfo(): Promise<RemoteUpdateInfo | null> {
  try {
    const response = await fetch(G_BROWSER_RELEASES_API, {
      headers: {
        Accept: "application/vnd.github.v3+json",
        "User-Agent": "G-Browser-UpdateChecker",
      },
      cache: "no-store",
    });

    if (!response.ok) {
      console.warn(
        `[NoranekoUpdateChecker] GitHub releases API status: ${response.status}`,
      );
      return null;
    }

    const payload = await response.json();
    const parsed = parseGitHubReleasePayload(payload);
    if (!parsed) {
      return null;
    }

    return {
      appVersion: parsed.version,
      appVersion2: parsed.version,
      buildID: parsed.targetCommitish,
      buildID2: parsed.targetCommitish,
      displayVersion: parsed.name,
      detailsURL: parsed.detailsURL,
      patchURL: parsed.installerUrl ?? parsed.detailsURL,
      patchSize: parsed.installerSize,
      patchType: "complete",
      patchHashFunction: "sha256",
      patchHashValue: "",
      updateType: getUpdateType(getLocalVersion(), parsed.version) ?? "minor",
      installerName: parsed.installerName,
      sha256Url: parsed.sha256Url,
      publishedAt: parsed.publishedAt,
    };
  } catch (error) {
    console.warn(
      "[NoranekoUpdateChecker] Check update status message:",
      error,
    );
    return null;
  }
}

/**
 * Parse update.xml content to extract version info.
 */
export function parseUpdateXml(xmlText: string): RemoteUpdateInfo | null {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlText, "application/xml");

    const parserError = doc.querySelector("parsererror");
    if (parserError) {
      console.error(
        "[NoranekoUpdateChecker] XML parsing error:",
        parserError.textContent,
      );
      return null;
    }

    const updateElement = doc.querySelector("update");
    if (!updateElement) {
      console.error("[NoranekoUpdateChecker] No <update> element found in XML");
      return null;
    }

    const patchElement = doc.querySelector("patch");

    return {
      appVersion: updateElement.getAttribute("appVersion") ?? "",
      appVersion2: updateElement.getAttribute("appVersion2") ?? "",
      buildID: updateElement.getAttribute("buildID") ?? "",
      buildID2: updateElement.getAttribute("buildID2") ?? "",
      displayVersion: updateElement.getAttribute("displayVersion") ?? "",
      detailsURL: updateElement.getAttribute("detailsURL") ?? "",
      patchURL: patchElement?.getAttribute("URL") ?? "",
      patchSize: parseInt(patchElement?.getAttribute("size") ?? "0", 10),
      patchType: patchElement?.getAttribute("type") ?? "complete",
      patchHashFunction: patchElement?.getAttribute("hashFunction") ?? "",
      patchHashValue: patchElement?.getAttribute("hashValue") ?? "",
      updateType: updateElement.getAttribute("type") ?? "major",
    };
  } catch (error) {
    console.error(
      "[NoranekoUpdateChecker] Error parsing update.xml status message:",
      error,
    );
    return null;
  }
}

/**
 * Check for version2-based updates by comparing local and remote versions.
 */
export async function checkForVersion2Updates(): Promise<Version2UpdateStatus> {
  const localVersion2 = getLocalVersion();
  const localBuildID2 = String(NoranekoConstants.buildID2 ?? "");

  const remoteInfo = await fetchRemoteUpdateInfo();

  if (!remoteInfo) {
    return {
      hasUpdate: false,
      updateType: null,
      localVersion2,
      localBuildID2,
      remoteVersion2: null,
      remoteBuildID2: null,
      detailsURL: null,
    };
  }

  const remoteVersion2 = remoteInfo.appVersion2;
  const remoteBuildID2 = remoteInfo.buildID2;

  if (!remoteVersion2) {
    console.warn(
      "[NoranekoUpdateChecker] Remote appVersion2 is empty, skipping update check",
    );
    return {
      hasUpdate: false,
      updateType: null,
      localVersion2,
      localBuildID2,
      remoteVersion2: null,
      remoteBuildID2: null,
      detailsURL: null,
    };
  }

  const versionComparison = compareVersions(localVersion2, remoteVersion2);
  const isVersionUpgrade = versionComparison === 1;
  const hasUpdate = isVersionUpgrade;

  const updateType = isVersionUpgrade
    ? getUpdateType(localVersion2, remoteVersion2)
    : null;

  return {
    hasUpdate,
    updateType,
    localVersion2,
    localBuildID2,
    remoteVersion2,
    remoteBuildID2,
    detailsURL: remoteInfo.detailsURL,
  };
}

/**
 * Check for updates based on version2 (local pref comparison).
 */
export function checkIfUpdatedOnStartup(): UpdateInfo {
  const newVersion = getLocalVersion();

  const oldVersion2 = Services.prefs.getStringPref(PREF_OLD_VERSION2, "");
  const legacyOldVersion = Services.prefs.getStringPref(
    PREF_OLD_VERSION_LEGACY,
    "",
  );

  const hasVersion2Pref = oldVersion2 !== "";
  const hasLegacyPref = legacyOldVersion !== "";
  const isFirstRun = !hasVersion2Pref && !hasLegacyPref;

  if (isFirstRun) {
    return {
      isFirstRun: true,
      isUpdated: false,
      updateType: null,
      oldVersion: null,
      newVersion,
    };
  }

  if (!hasVersion2Pref && hasLegacyPref) {
    console.log(
      `[NoranekoUpdateChecker] Migrating from legacy version system. Legacy version: ${legacyOldVersion}`,
    );
    return {
      isFirstRun: false,
      isUpdated: true,
      updateType: "minor",
      oldVersion: null,
      newVersion,
    };
  }

  const versionComparison = compareVersions(oldVersion2, newVersion);
  const isUpdated = versionComparison === 1;
  const updateType = isUpdated ? getUpdateType(oldVersion2, newVersion) : null;

  return {
    isFirstRun: false,
    isUpdated,
    updateType,
    oldVersion: oldVersion2,
    newVersion,
  };
}

/**
 * Save the current version2 to preferences.
 */
export function saveCurrentVersion(): void {
  const currentVersion = getLocalVersion();
  Services.prefs.setStringPref(PREF_OLD_VERSION2, currentVersion);
}

type UpdateListener = (state: GBrowserUpdateState) => void;

class GBrowserUpdaterService {
  private state: GBrowserUpdateState;
  private listeners = new Set<UpdateListener>();
  private inFlightCheck: Promise<GBrowserUpdateState> | null = null;
  private inFlightDownload: Promise<GBrowserUpdateState> | null = null;
  private backgroundTimerId: number | null = null;
  private backgroundInitialized = false;
  private quitObserverRegistered = false;

  constructor() {
    this.state = createInitialUpdateState(getLocalVersion(), {
      canAutoInstall: isWindowsPlatform(),
      autoCheck: this.readBoolPref(PREF_AUTO_CHECK, true),
      autoDownload: this.readBoolPref(PREF_AUTO_DOWNLOAD, true),
    });
  }

  private readBoolPref(name: string, fallback: boolean): boolean {
    try {
      return Services.prefs.getBoolPref(name, fallback);
    } catch {
      return fallback;
    }
  }

  private emit(): void {
    const snapshot = this.getState();
    for (const listener of Array.from(this.listeners)) {
      try {
        listener(snapshot);
      } catch (error) {
        console.warn("[GBrowserUpdater] Listener callback failed:", error);
      }
    }
    try {
      Services.obs.notifyObservers(
        null,
        UPDATE_STATE_OBSERVER_TOPIC,
        JSON.stringify(snapshot),
      );
    } catch (error) {
      console.debug("[GBrowserUpdater] Observer notification skipped:", error);
    }
  }

  private updateState(patch: Partial<GBrowserUpdateState>): GBrowserUpdateState {
    this.state = {
      ...this.state,
      ...patch,
      currentVersion: getLocalVersion(),
      canAutoInstall: isWindowsPlatform(),
      autoCheck: this.readBoolPref(PREF_AUTO_CHECK, true),
      autoDownload: this.readBoolPref(PREF_AUTO_DOWNLOAD, true),
    };
    this.emit();
    return this.getState();
  }

  public getState(): GBrowserUpdateState {
    return {
      ...this.state,
      currentVersion: getLocalVersion(),
      canAutoInstall: isWindowsPlatform(),
      autoCheck: this.readBoolPref(PREF_AUTO_CHECK, true),
      autoDownload: this.readBoolPref(PREF_AUTO_DOWNLOAD, true),
    };
  }

  public subscribe(listener: UpdateListener): () => void {
    this.listeners.add(listener);
    try {
      listener(this.getState());
    } catch (error) {
      console.warn("[GBrowserUpdater] Initial listener notification failed:", error);
    }
    return () => {
      this.listeners.delete(listener);
    };
  }

  public setAutoCheck(enabled: boolean): GBrowserUpdateState {
    try {
      Services.prefs.setBoolPref(PREF_AUTO_CHECK, Boolean(enabled));
    } catch (error) {
      console.warn("[GBrowserUpdater] Failed to save autoCheck pref:", error);
    }
    if (enabled && !isAutomationOrTestSession()) {
      this.scheduleNextBackgroundCheck(PERIODIC_CHECK_INTERVAL_MS);
    } else if (!enabled) {
      this.clearBackgroundTimer();
    }
    return this.updateState({ autoCheck: Boolean(enabled) });
  }

  public setAutoDownload(enabled: boolean): GBrowserUpdateState {
    try {
      Services.prefs.setBoolPref(PREF_AUTO_DOWNLOAD, Boolean(enabled));
    } catch (error) {
      console.warn("[GBrowserUpdater] Failed to save autoDownload pref:", error);
    }
    return this.updateState({ autoDownload: Boolean(enabled) });
  }

  private clearBackgroundTimer(): void {
    if (this.backgroundTimerId !== null) {
      try {
        clearTimeout(this.backgroundTimerId);
      } catch (error) {
        console.debug("[GBrowserUpdater] Timer clear skipped:", error);
      }
      this.backgroundTimerId = null;
    }
  }

  private scheduleNextBackgroundCheck(delayMs: number): void {
    this.clearBackgroundTimer();
    if (!this.readBoolPref(PREF_AUTO_CHECK, true)) return;
    if (isAutomationOrTestSession()) return;

    this.backgroundTimerId = setTimeout(() => {
      this.backgroundTimerId = null;
      if (!this.readBoolPref(PREF_AUTO_CHECK, true)) return;
      this.checkForUpdates({ manual: false, autoDownloadIfEnabled: true })
        .catch((error) => {
          console.warn("[GBrowserUpdater] Scheduled background check failed:", error);
        })
        .finally(() => {
          this.scheduleNextBackgroundCheck(PERIODIC_CHECK_INTERVAL_MS);
        });
    }, delayMs);
  }

  private readonly quitObserver = {
    observe: (_subject: unknown, topic: string) => {
      if (topic !== "quit-application") return;
      this.clearBackgroundTimer();
      this.listeners.clear();
      if (this.quitObserverRegistered) {
        try {
          Services.obs.removeObserver(this.quitObserver, "quit-application");
        } catch (error) {
          console.debug("[GBrowserUpdater] Quit observer removal skipped:", error);
        }
        this.quitObserverRegistered = false;
      }
    },
  };

  public initBackgroundChecks(): void {
    if (this.backgroundInitialized) return;
    this.backgroundInitialized = true;

    if (!this.quitObserverRegistered) {
      try {
        Services.obs.addObserver(this.quitObserver, "quit-application");
        this.quitObserverRegistered = true;
      } catch (error) {
        console.warn("[GBrowserUpdater] Failed to register quit observer:", error);
      }
    }

    if (isAutomationOrTestSession()) {
      return;
    }
    if (!this.readBoolPref(PREF_AUTO_CHECK, true)) {
      return;
    }

    this.scheduleNextBackgroundCheck(STARTUP_CHECK_DELAY_MS);
  }

  public checkForUpdates(options?: {
    manual?: boolean;
    autoDownloadIfEnabled?: boolean;
  }): Promise<GBrowserUpdateState> {
    if (
      this.state.phase === "downloading" ||
      this.state.phase === "verifying" ||
      this.state.phase === "restarting"
    ) {
      return Promise.resolve(this.getState());
    }

    if (this.inFlightCheck) {
      return this.inFlightCheck;
    }

    const run = (async (): Promise<GBrowserUpdateState> => {
      const prevStagedVersion =
        this.state.phase === "readyToRestart" ? this.state.availableVersion : null;
      const prevStagedPath =
        this.state.phase === "readyToRestart"
          ? this.state.stagedInstallerPath
          : null;

      this.updateState({
        phase: "checking",
        errorMessage: null,
      });

      const remoteInfo = await fetchRemoteUpdateInfo();
      const nowIso = new Date().toISOString();

      if (!remoteInfo || !remoteInfo.appVersion2) {
        if (prevStagedVersion && prevStagedPath) {
          return this.updateState({
            phase: "readyToRestart",
            lastCheckedAt: nowIso,
          });
        }
        return this.updateState({
          phase: "checkFailed",
          lastCheckedAt: nowIso,
          errorMessage: "Unable to reach G-Browser GitHub Releases.",
        });
      }

      const localVersion = getLocalVersion();
      const cmp = compareVersions(localVersion, remoteInfo.appVersion2);

      if (cmp !== 1) {
        return this.updateState({
          phase: "upToDate",
          availableVersion: null,
          releaseName: remoteInfo.displayVersion,
          releaseNotesUrl: remoteInfo.detailsURL,
          installerUrl: null,
          installerName: null,
          installerSize: 0,
          sha256Url: null,
          expectedSha256: null,
          downloadedBytes: 0,
          totalBytes: 0,
          percent: 0,
          stagedInstallerPath: null,
          lastCheckedAt: nowIso,
          publishedAt: remoteInfo.publishedAt ?? null,
          errorMessage: null,
        });
      }

      // If this exact newer version is already downloaded and verified on disk,
      // stay directly in readyToRestart.
      if (
        prevStagedVersion === remoteInfo.appVersion2 &&
        prevStagedPath &&
        (await IOUtils.exists(prevStagedPath))
      ) {
        return this.updateState({
          phase: "readyToRestart",
          lastCheckedAt: nowIso,
          errorMessage: null,
        });
      }

      const availableState = this.updateState({
        phase: "available",
        availableVersion: remoteInfo.appVersion2,
        releaseName: remoteInfo.displayVersion,
        releaseNotesUrl: remoteInfo.detailsURL,
        installerUrl:
          remoteInfo.patchURL && isTrustedUpdateUrl(remoteInfo.patchURL)
            ? remoteInfo.patchURL
            : null,
        installerName:
          remoteInfo.installerName ?? "G-Browser-Setup-x64.exe",
        installerSize: remoteInfo.patchSize,
        sha256Url:
          remoteInfo.sha256Url && isTrustedUpdateUrl(remoteInfo.sha256Url)
            ? remoteInfo.sha256Url
            : null,
        expectedSha256: null,
        downloadedBytes: 0,
        totalBytes: remoteInfo.patchSize,
        percent: 0,
        stagedInstallerPath: null,
        lastCheckedAt: nowIso,
        publishedAt: remoteInfo.publishedAt ?? null,
        errorMessage: null,
      });

      const shouldAutoDownload =
        Boolean(options?.autoDownloadIfEnabled) &&
        isWindowsPlatform() &&
        Boolean(availableState.installerUrl) &&
        this.readBoolPref(PREF_AUTO_DOWNLOAD, true);

      if (shouldAutoDownload) {
        return await this.downloadUpdate();
      }

      return availableState;
    })();

    this.inFlightCheck = run;
    run.finally(() => {
      if (this.inFlightCheck === run) {
        this.inFlightCheck = null;
      }
    });
    return run;
  }

  public downloadUpdate(): Promise<GBrowserUpdateState> {
    if (this.inFlightDownload) {
      return this.inFlightDownload;
    }

    const run = (async (): Promise<GBrowserUpdateState> => {
      if (this.state.phase === "readyToRestart" && this.state.stagedInstallerPath) {
        if (await IOUtils.exists(this.state.stagedInstallerPath)) {
          return this.getState();
        }
      }

      if (!this.state.availableVersion || !this.state.installerUrl) {
        const checked = await this.checkForUpdates({ manual: true });
        if (checked.phase !== "available" || !checked.installerUrl) {
          return checked;
        }
      }

      const installerUrl = this.state.installerUrl;
      const version = this.state.availableVersion;
      const installerName = this.state.installerName ?? "G-Browser-Setup-x64.exe";
      const sha256Url = this.state.sha256Url;

      if (!installerUrl || !version || !isTrustedUpdateUrl(installerUrl)) {
        return this.updateState({
          phase: "downloadFailed",
          errorMessage: "Untrusted or missing update download URL.",
        });
      }

      if (!isWindowsPlatform()) {
        this.openUrlInBrowser(this.state.releaseNotesUrl ?? G_BROWSER_RELEASES_PAGE);
        return this.getState();
      }

      const safeVersion = version.replace(/[^0-9A-Za-z._-]/g, "_");
      const updateDir = PathUtils.join(PathUtils.tempDir, "G-Browser-Update");
      const stagingPath = PathUtils.join(
        updateDir,
        `G-Browser-Setup-${safeVersion}.exe`,
      );
      const partPath = `${stagingPath}.part`;

      try {
        await IOUtils.makeDirectory(updateDir, { ignoreExisting: true });
        await IOUtils.remove(partPath, { ignoreAbsent: true });

        this.updateState({
          phase: "downloading",
          downloadedBytes: 0,
          totalBytes: this.state.installerSize,
          percent: 0,
          errorMessage: null,
        });

        const response = await fetch(installerUrl, {
          headers: { "User-Agent": "G-Browser-UpdateChecker" },
          redirect: "follow",
        });

        if (!response.ok || !response.body) {
          throw new Error(`HTTP ${response.status} while downloading update`);
        }

        if (response.url && !isTrustedUpdateUrl(response.url)) {
          throw new Error(`Redirected to untrusted host: ${response.url}`);
        }

        const headerLen = Number(response.headers.get("content-length") ?? "0");
        const totalBytes =
          Number.isFinite(headerLen) && headerLen > 0
            ? headerLen
            : this.state.installerSize;

        const hasher = Cc["@mozilla.org/security/hash;1"].createInstance(
          Ci.nsICryptoHash,
        );
        hasher.init(Ci.nsICryptoHash.SHA256);

        const reader = response.body.getReader();
        let downloadedBytes = 0;
        let lastEmitMs = Date.now();
        let lastPercent = -1;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (!value || value.byteLength === 0) continue;

          hasher.update(value, value.byteLength);
          await IOUtils.write(partPath, value, { mode: "appendOrCreate" });

          downloadedBytes += value.byteLength;
          const percent =
            totalBytes > 0
              ? Math.min(99, Math.floor((downloadedBytes / totalBytes) * 100))
              : 0;
          const now = Date.now();
          if (
            now - lastEmitMs >= PROGRESS_EMIT_INTERVAL_MS ||
            percent - lastPercent >= 2
          ) {
            lastEmitMs = now;
            lastPercent = percent;
            this.updateState({
              phase: "downloading",
              downloadedBytes,
              totalBytes,
              percent,
            });
          }
        }

        if (downloadedBytes <= 0) {
          throw new Error("Downloaded installer is empty");
        }

        const binaryDigest = hasher.finish(false);
        const actualSha256 = Array.from(binaryDigest as string, (ch: string) =>
          ch.charCodeAt(0).toString(16).padStart(2, "0"),
        ).join("");

        this.updateState({
          phase: "verifying",
          downloadedBytes,
          totalBytes: totalBytes || downloadedBytes,
          percent: 100,
        });

        let expectedSha256: string | null = null;
        if (sha256Url && isTrustedUpdateUrl(sha256Url)) {
          const sumRes = await fetch(sha256Url, {
            headers: { "User-Agent": "G-Browser-UpdateChecker" },
            cache: "no-store",
          });
          if (!sumRes.ok) {
            throw new Error(`Unable to fetch SHA256SUMS.txt (HTTP ${sumRes.status})`);
          }
          const sumText = await sumRes.text();
          expectedSha256 = parseSha256Sums(sumText, installerName);
          if (!expectedSha256) {
            throw new Error(
              `Checksum entry missing for ${installerName} in SHA256SUMS.txt`,
            );
          }
          if (actualSha256 !== expectedSha256) {
            throw new Error(
              `SHA-256 verification failed (expected ${expectedSha256.slice(0, 12)}..., got ${actualSha256.slice(0, 12)}...)`,
            );
          }
        }

        await IOUtils.remove(stagingPath, { ignoreAbsent: true });
        await IOUtils.move(partPath, stagingPath);

        return this.updateState({
          phase: "readyToRestart",
          downloadedBytes,
          totalBytes: totalBytes || downloadedBytes,
          percent: 100,
          expectedSha256: expectedSha256 ?? actualSha256,
          stagedInstallerPath: stagingPath,
          errorMessage: null,
        });
      } catch (error) {
        try {
          await IOUtils.remove(partPath, { ignoreAbsent: true });
        } catch (cleanupErr) {
          console.debug("[GBrowserUpdater] Part file cleanup skipped:", cleanupErr);
        }
        const message =
          error instanceof Error ? error.message : String(error);
        console.error(
          "[GBrowserUpdater] Update download/verification failed status message:",
          error,
        );
        return this.updateState({
          phase: "downloadFailed",
          stagedInstallerPath: null,
          errorMessage: message,
        });
      }
    })();

    this.inFlightDownload = run;
    run.finally(() => {
      if (this.inFlightDownload === run) {
        this.inFlightDownload = null;
      }
    });
    return run;
  }

  public async applyUpdate(): Promise<{ started: boolean; error?: string }> {
    if (!isWindowsPlatform()) {
      this.openUrlInBrowser(this.state.releaseNotesUrl ?? G_BROWSER_RELEASES_PAGE);
      return { started: true };
    }

    const stagedPath = this.state.stagedInstallerPath;
    if (!stagedPath || !(await IOUtils.exists(stagedPath))) {
      const msg = "Staged update installer not found on disk.";
      this.updateState({
        phase: "downloadFailed",
        stagedInstallerPath: null,
        errorMessage: msg,
      });
      return { started: false, error: msg };
    }

    try {
      // Respect unsaved tabs / quit confirmation prompts BEFORE spawning installer
      const cancelQuit = Cc["@mozilla.org/supports-PRBool;1"].createInstance(
        Ci.nsISupportsPRBool,
      );
      Services.obs.notifyObservers(
        cancelQuit,
        "quit-application-requested",
        "restart",
      );
      if (cancelQuit.data) {
        return { started: false, error: "Application exit was cancelled." };
      }

      this.updateState({ phase: "restarting", errorMessage: null });

      const installerFile = Cc["@mozilla.org/file/local;1"].createInstance(
        Ci.nsIFile,
      );
      installerFile.initWithPath(stagedPath);

      const process = Cc["@mozilla.org/process/util;1"].createInstance(
        Ci.nsIProcess,
      );
      process.init(installerFile);

      const pid = Number(Services.appinfo?.processID ?? 0);
      const args = ["/S", "/UPDATE", "--relaunch"];
      if (Number.isFinite(pid) && pid > 0) {
        args.push(`--wait-pid=${pid}`);
      }

      if (typeof process.runwAsync === "function") {
        process.runwAsync(args, args.length, null, false);
      } else {
        process.runAsync(args, args.length, null, false);
      }

      Services.startup.quit(Ci.nsIAppStartup.eAttemptQuit);
      return { started: true };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : String(error);
      console.error(
        "[GBrowserUpdater] Failed to launch staged update installer status message:",
        error,
      );
      this.updateState({
        phase: "readyToRestart",
        errorMessage: message,
      });
      return { started: false, error: message };
    }
  }

  private openUrlInBrowser(url: string): void {
    try {
      const win = Services.wm.getMostRecentWindow("navigator:browser") as
        | (Window & {
          openUILinkIn?: (u: string, where: string, opts: unknown) => void;
          gBrowser?: {
            addTab: (u: string, opts: unknown) => unknown;
            selectedTab: unknown;
          };
        })
        | null;
      if (!win) return;
      if (typeof win.openUILinkIn === "function") {
        win.openUILinkIn(url, "tab", { inBackground: false });
      } else if (win.gBrowser?.addTab) {
        win.gBrowser.selectedTab = win.gBrowser.addTab(url, {
          triggeringPrincipal:
            Services.scriptSecurityManager.getSystemPrincipal(),
        });
      }
      win.focus();
    } catch (error) {
      console.warn("[GBrowserUpdater] Could not open release URL:", error);
    }
  }
}

export const GBrowserUpdater = new GBrowserUpdaterService();

/**
 * Check for version2 updates and stage an automatic download when enabled.
 */
export async function triggerUpdateIfNeeded(): Promise<{
  triggered: boolean;
  status: Version2UpdateStatus;
}> {
  const status = await checkForVersion2Updates();

  if (!status.hasUpdate) {
    console.log("[NoranekoUpdateChecker] No version2 update available");
    return { triggered: false, status };
  }

  console.log(
    `[NoranekoUpdateChecker] Version2 update detected: ${status.localVersion2} -> ${status.remoteVersion2}`,
  );

  const state = await GBrowserUpdater.checkForUpdates({
    manual: false,
    autoDownloadIfEnabled: true,
  });

  return {
    triggered:
      state.phase === "readyToRestart" || state.phase === "downloading",
    status,
  };
}
