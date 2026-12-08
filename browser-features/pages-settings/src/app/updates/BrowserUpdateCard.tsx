// SPDX-License-Identifier: MPL-2.0

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/common/card.tsx";
import { Button } from "@/components/common/button.tsx";
import { Switch } from "@/components/common/switch.tsx";
import { rpc } from "@/lib/rpc/rpc.ts";
import {
  formatUpdateBytes,
  G_BROWSER_RELEASE_NOTES_PAGE,
  type GBrowserUpdateState,
} from "../../../../modules/common/update-utils.ts";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";

const POLL_INTERVAL_MS = 500;

function openExternalLinkSafe(url: string): void {
  const opener = (
    globalThis as unknown as {
      NROpenExternalLink?: (target: string) => void;
      NRAddTab?: (target: string) => void;
    }
  );
  if (typeof opener.NROpenExternalLink === "function") {
    opener.NROpenExternalLink(url);
  } else if (typeof opener.NRAddTab === "function") {
    opener.NRAddTab(url);
  } else {
    globalThis.open(url, "_blank", "noopener,noreferrer");
  }
}

export function BrowserUpdateCard() {
  const { t } = useTranslation();
  const [state, setState] = useState<GBrowserUpdateState | null>(null);
  const [busyAction, setBusyAction] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const refreshState = useCallback(async () => {
    try {
      const snapshot = await rpc.getBrowserUpdateState();
      if (snapshot && typeof snapshot === "object" && "phase" in snapshot) {
        setState(snapshot);
        setLocalError(null);
      }
    } catch (error) {
      console.debug("[BrowserUpdateCard] Update RPC unavailable:", error);
    }
  }, []);

  useEffect(() => {
    void refreshState();
    return () => stopPolling();
  }, [refreshState, stopPolling]);

  useEffect(() => {
    const isActiveTransfer =
      state?.phase === "checking" ||
      state?.phase === "downloading" ||
      state?.phase === "verifying";

    if (isActiveTransfer) {
      if (pollTimerRef.current === null) {
        pollTimerRef.current = setInterval(() => {
          void refreshState();
        }, POLL_INTERVAL_MS);
      }
    } else {
      stopPolling();
    }
  }, [state?.phase, refreshState, stopPolling]);

  const handleCheck = async () => {
    setBusyAction(true);
    setLocalError(null);
    try {
      const next = await rpc.checkForBrowserUpdates();
      if (next && typeof next === "object" && "phase" in next) {
        setState(next);
      }
    } catch (error) {
      console.error("[BrowserUpdateCard] Check for updates failed status message:", error);
      setLocalError(
        t("updates.browserUpdate.checkFailed", {
          defaultValue: "Could not check for updates. Please try again later.",
        }),
      );
    } finally {
      setBusyAction(false);
    }
  };

  const handleDownload = async () => {
    setBusyAction(true);
    setLocalError(null);
    try {
      const next = await rpc.downloadBrowserUpdate();
      if (next && typeof next === "object" && "phase" in next) {
        setState(next);
      }
    } catch (error) {
      console.error("[BrowserUpdateCard] Download update failed status message:", error);
      setLocalError(
        t("updates.browserUpdate.downloadFailed", {
          defaultValue: "Update download or SHA-256 verification failed.",
        }),
      );
    } finally {
      setBusyAction(false);
    }
  };

  const handleApply = async () => {
    setBusyAction(true);
    setLocalError(null);
    try {
      const res = await rpc.applyBrowserUpdate();
      if (!res?.started && res?.error) {
        setLocalError(res.error);
      }
      await refreshState();
    } catch (error) {
      console.error("[BrowserUpdateCard] Apply update failed status message:", error);
      setLocalError(
        t("updates.browserUpdate.applyFailed", {
          defaultValue: "Could not launch update installer.",
        }),
      );
    } finally {
      setBusyAction(false);
    }
  };

  const handleToggleAutoCheck = async (checked: boolean) => {
    try {
      const next = await rpc.setBrowserUpdateAutoCheck(checked);
      if (next && typeof next === "object" && "phase" in next) {
        setState(next);
      }
    } catch (error) {
      console.error("[BrowserUpdateCard] Save autoCheck failed status message:", error);
    }
  };

  const handleToggleAutoDownload = async (checked: boolean) => {
    try {
      const next = await rpc.setBrowserUpdateAutoDownload(checked);
      if (next && typeof next === "object" && "phase" in next) {
        setState(next);
      }
    } catch (error) {
      console.error("[BrowserUpdateCard] Save autoDownload failed status message:", error);
    }
  };

  const phase = state?.phase ?? "idle";
  const currentVersion = state?.currentVersion ?? "";
  const availableVersion = state?.availableVersion ?? null;
  const percent = state?.percent ?? 0;
  const releaseNotesUrl =
    state?.releaseNotesUrl || G_BROWSER_RELEASE_NOTES_PAGE;
  const isWorking =
    busyAction ||
    phase === "checking" ||
    phase === "downloading" ||
    phase === "verifying" ||
    phase === "restarting";

  const statusText = (() => {
    switch (phase) {
      case "checking":
        return t("updates.browserUpdate.checking", {
          defaultValue: "Checking for G-Browser updates…",
        });
      case "upToDate":
        return t("updates.browserUpdate.upToDate", {
          defaultValue: "G-Browser is up to date.",
        });
      case "available":
        return t("updates.browserUpdate.available", {
          version: availableVersion ? `v${availableVersion}` : "",
          defaultValue: `A new version is available: v${availableVersion ?? ""}`,
        });
      case "downloading":
        return t("updates.browserUpdate.downloading", {
          downloaded: formatUpdateBytes(state?.downloadedBytes ?? 0),
          total: formatUpdateBytes(state?.totalBytes ?? 0),
          percent,
          defaultValue: `Downloading update… ${formatUpdateBytes(state?.downloadedBytes ?? 0)} / ${formatUpdateBytes(state?.totalBytes ?? 0)} (${percent}%)`,
        });
      case "verifying":
        return t("updates.browserUpdate.verifying", {
          defaultValue: "Verifying SHA-256 package integrity…",
        });
      case "readyToRestart":
        return t("updates.browserUpdate.readyToRestart", {
          version: availableVersion ? `v${availableVersion}` : "",
          defaultValue: `G-Browser v${availableVersion ?? ""} is downloaded and verified. Restart to complete the update.`,
        });
      case "restarting":
        return t("updates.browserUpdate.restarting", {
          defaultValue: "Launching verified updater and restarting G-Browser…",
        });
      case "checkFailed":
        return t("updates.browserUpdate.checkFailed", {
          defaultValue: "Could not check for updates. Please try again later.",
        });
      case "downloadFailed":
        return t("updates.browserUpdate.downloadFailed", {
          defaultValue: "Update download or SHA-256 verification failed.",
        });
      default:
        return t("updates.browserUpdate.idle", {
          defaultValue: "Check GitHub Releases for the latest G-Browser version.",
        });
    }
  })();

  const formattedLastCheck = state?.lastCheckedAt
    ? new Date(state.lastCheckedAt).toLocaleString()
    : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />
          {t("updates.browserUpdate.title", {
            defaultValue: "G-Browser Updates",
          })}
        </CardTitle>
        <CardDescription>
          {t("updates.browserUpdate.description", {
            defaultValue:
              "Keep G-Browser up to date automatically with SHA-256 verified releases.",
          })}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-base-300 bg-base-200/40 p-4">
          <div className="space-y-1">
            {currentVersion && (
              <div className="text-sm font-semibold">
                {t("updates.browserUpdate.currentVersion", {
                  version: `v${currentVersion}`,
                  defaultValue: `Current version: v${currentVersion}`,
                })}
              </div>
            )}
            <div
              className="flex items-center gap-2 text-sm text-base-content/80"
              role="status"
              aria-live="polite"
              aria-busy={isWorking}
            >
              {(phase === "upToDate" || phase === "readyToRestart") && (
                <CheckCircle2
                  className="h-4 w-4 text-success shrink-0"
                  aria-hidden="true"
                />
              )}
              <span>{statusText}</span>
            </div>
            {formattedLastCheck && (
              <div className="text-xs text-base-content/60">
                {t("updates.browserUpdate.lastChecked", {
                  time: formattedLastCheck,
                  defaultValue: `Last checked: ${formattedLastCheck}`,
                })}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {phase === "available" && (
              <Button
                type="button"
                onClick={handleDownload}
                disabled={isWorking}
              >
                <Download className="mr-2 h-4 w-4" aria-hidden="true" />
                {t("updates.browserUpdate.downloadButton", {
                  version: availableVersion ? `v${availableVersion}` : "",
                  defaultValue: `Download v${availableVersion ?? ""}`,
                })}
              </Button>
            )}

            {phase === "readyToRestart" && (
              <Button
                type="button"
                onClick={handleApply}
                disabled={isWorking}
              >
                <RotateCcw className="mr-2 h-4 w-4" aria-hidden="true" />
                {t("updates.browserUpdate.restartButton", {
                  defaultValue: "Restart and Update",
                })}
              </Button>
            )}

            {phase !== "readyToRestart" && phase !== "downloading" && phase !== "verifying" && (
              <Button
                type="button"
                variant={phase === "available" ? "secondary" : "primary"}
                onClick={handleCheck}
                disabled={isWorking}
              >
                <RefreshCw
                  className={`mr-2 h-4 w-4 ${phase === "checking" ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                {t("updates.browserUpdate.checkButton", {
                  defaultValue: "Check for Updates",
                })}
              </Button>
            )}

            <Button
              type="button"
              variant="secondary"
              onClick={() => openExternalLinkSafe(releaseNotesUrl)}
            >
              <ExternalLink className="mr-2 h-4 w-4" aria-hidden="true" />
              {t("updates.browserUpdate.releaseNotesButton", {
                defaultValue: "Release Notes",
              })}
            </Button>
          </div>
        </div>

        {(phase === "downloading" || phase === "verifying") && (
          <div className="space-y-2">
            <div
              className="h-2.5 w-full overflow-hidden rounded-full bg-base-300"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={phase === "verifying" ? 100 : percent}
              aria-label={statusText}
            >
              <div
                className="h-full rounded-full bg-primary transition-all duration-200"
                style={{ width: `${Math.max(4, phase === "verifying" ? 100 : percent)}%` }}
              />
            </div>
          </div>
        )}

        {(localError ||
          ((phase === "checkFailed" || phase === "downloadFailed") &&
            state?.errorMessage)) && (
          <div
            role="alert"
            className="rounded-md border border-error/40 bg-error/10 p-3 text-sm text-error"
          >
            {localError ?? state?.errorMessage}
          </div>
        )}

        <div className="space-y-4 border-t border-base-300 pt-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <label
                htmlFor="gbrowser-update-auto-check"
                className="font-medium cursor-pointer"
              >
                {t("updates.browserUpdate.autoCheckLabel", {
                  defaultValue: "Automatically check for updates",
                })}
              </label>
              <p className="text-sm text-base-content/60">
                {t("updates.browserUpdate.autoCheckDescription", {
                  defaultValue:
                    "Check GitHub Releases periodically in the background after G-Browser starts.",
                })}
              </p>
            </div>
            <Switch
              id="gbrowser-update-auto-check"
              checked={state?.autoCheck ?? true}
              onChange={(e) => handleToggleAutoCheck(e.target.checked)}
            />
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <label
                htmlFor="gbrowser-update-auto-download"
                className="font-medium cursor-pointer"
              >
                {t("updates.browserUpdate.autoDownloadLabel", {
                  defaultValue:
                    "Automatically download and verify updates in the background",
                })}
              </label>
              <p className="text-sm text-base-content/60">
                {t("updates.browserUpdate.autoDownloadDescription", {
                  defaultValue:
                    "Download and SHA-256 verify new installers silently so you can update with a single restart.",
                })}
              </p>
            </div>
            <Switch
              id="gbrowser-update-auto-download"
              checked={state?.autoDownload ?? true}
              disabled={!(state?.autoCheck ?? true)}
              onChange={(e) => handleToggleAutoDownload(e.target.checked)}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
