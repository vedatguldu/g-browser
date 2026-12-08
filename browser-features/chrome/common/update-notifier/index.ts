/* -*- indent-tabs-mode: nil; js-indent-level: 2 -*-
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

import { onCleanup } from "solid-js";
import i18next from "i18next";
import { addI18nObserver } from "#i18n/config-browser-chrome.ts";
import { noraComponent, NoraComponentBase } from "#features-chrome/utils/base";
import type { GBrowserUpdateState } from "../../../modules/common/update-utils.ts";

const UPDATE_STATE_TOPIC = "gbrowser-update-state-changed";
const NOTIFICATION_VALUE = "gbrowser-update-ready";
const MENU_ITEM_ID = "gbrowser-check-updates-menuitem";

interface NotificationButton {
  label: string;
  accessKey?: string;
  callback: () => boolean | void;
}

interface NotificationBoxLike {
  PRIORITY_INFO_HIGH?: number;
  getNotificationWithValue(value: string): { close?: () => void } | null;
  appendNotification(
    value: string,
    options: { label: string; priority: number },
    buttons: NotificationButton[],
  ): unknown;
}

const dismissedVersions = new Set<string>();

@noraComponent(import.meta.hot)
export default class UpdateNotifier extends NoraComponentBase {
  init(): void {
    const doc = typeof document !== "undefined" ? document : null;
    if (!doc) return;

    const rootEl = doc.documentElement;
    if (
      rootEl?.hasAttribute("taskbartab") ||
      (rootEl?.getAttribute("windowclass") || "").startsWith("floorp-")
    ) {
      return;
    }

    let disposed = false;
    let menuItem: XULElement | null = null;

    const openUpdatesSettings = () => {
      try {
        const win = globalThis as unknown as {
          openTrustedLinkIn?: (url: string, where: string) => void;
          switchToTabHavingURI?: (url: string, openNew: boolean) => void;
        };
        if (typeof win.switchToTabHavingURI === "function") {
          win.switchToTabHavingURI("about:hub#/about/updates", true);
        } else if (typeof win.openTrustedLinkIn === "function") {
          win.openTrustedLinkIn("about:hub#/about/updates", "tab");
        }
      } catch (error) {
        console.warn("[UpdateNotifier] Could not open updates settings:", error);
      }
    };

    const getCheckUpdatesLabel = () =>
      i18next.t("updateNotifier.checkForUpdates", {
        defaultValue: "Check for G-Browser Updates…",
      });

    const installHelpMenuItem = () => {
      const helpPopup = doc.getElementById("menu_HelpPopup");
      if (!helpPopup || doc.getElementById(MENU_ITEM_ID)) return;

      const item = doc.createXULElement("menuitem") as XULElement;
      item.id = MENU_ITEM_ID;
      item.setAttribute("label", getCheckUpdatesLabel());
      item.addEventListener("command", openUpdatesSettings);

      const aboutItem = doc.getElementById("aboutName");
      if (aboutItem && aboutItem.parentElement === helpPopup) {
        helpPopup.insertBefore(item, aboutItem);
      } else {
        helpPopup.appendChild(item);
      }
      menuItem = item;
    };

    installHelpMenuItem();

    addI18nObserver(() => {
      if (menuItem) {
        menuItem.setAttribute("label", getCheckUpdatesLabel());
      }
    });

    const showReadyBanner = (state: GBrowserUpdateState) => {
      if (disposed || !state.availableVersion) return;
      if (dismissedVersions.has(state.availableVersion)) return;

      const recentWin = Services.wm?.getMostRecentWindow?.("navigator:browser");
      if (recentWin && recentWin !== globalThis) return;

      const box = (
        globalThis as unknown as {
          gNotificationBox?: NotificationBoxLike;
        }
      ).gNotificationBox;
      if (!box) return;
      if (box.getNotificationWithValue(NOTIFICATION_VALUE)) return;

      const versionLabel = `v${state.availableVersion}`;
      const message = i18next.t("updateNotifier.readyMessage", {
        version: versionLabel,
        defaultValue: `G-Browser ${versionLabel} is ready. Restart to complete the update.`,
      });
      const restartLabel = i18next.t("updateNotifier.restartNow", {
        defaultValue: "Restart Now",
      });
      const notesLabel = i18next.t("updateNotifier.releaseNotes", {
        defaultValue: "Release Notes",
      });
      const laterLabel = i18next.t("updateNotifier.later", {
        defaultValue: "Later",
      });

      const { GBrowserUpdater } = ChromeUtils.importESModule(
        "resource://noraneko/modules/NoranekoUpdateChecker.sys.mjs",
      ) as {
        GBrowserUpdater: {
          applyUpdate: () => Promise<{ started: boolean; error?: string }>;
        };
      };

      box.appendNotification(
        NOTIFICATION_VALUE,
        {
          label: message,
          priority: box.PRIORITY_INFO_HIGH ?? 3,
        },
        [
          {
            label: restartLabel,
            callback: () => {
              void GBrowserUpdater.applyUpdate();
              return false;
            },
          },
          {
            label: notesLabel,
            callback: () => {
              openUpdatesSettings();
              return true;
            },
          },
          {
            label: laterLabel,
            callback: () => {
              if (state.availableVersion) {
                dismissedVersions.add(state.availableVersion);
              }
              return false;
            },
          },
        ],
      );
    };

    const observer = {
      observe: (_subject: unknown, topic: string, data?: string) => {
        if (disposed || topic !== UPDATE_STATE_TOPIC || !data) return;
        try {
          const parsed = JSON.parse(data) as GBrowserUpdateState;
          if (parsed.phase === "readyToRestart") {
            showReadyBanner(parsed);
          }
        } catch (error) {
          console.debug("[UpdateNotifier] Invalid state payload:", error);
        }
      },
    };

    let observerRegistered = false;
    try {
      Services.obs.addObserver(observer, UPDATE_STATE_TOPIC);
      observerRegistered = true;
    } catch (error) {
      console.warn("[UpdateNotifier] Failed to register update observer:", error);
    }

    const cleanup = () => {
      if (disposed) return;
      disposed = true;
      if (observerRegistered) {
        observerRegistered = false;
        try {
          Services.obs.removeObserver(observer, UPDATE_STATE_TOPIC);
        } catch (error) {
          console.debug("[UpdateNotifier] Observer removal skipped:", error);
        }
      }
      if (menuItem) {
        menuItem.removeEventListener("command", openUpdatesSettings);
        menuItem.remove();
        menuItem = null;
      }
      globalThis.removeEventListener?.("unload", cleanup);
    };

    globalThis.addEventListener?.("unload", cleanup, { once: true });
    onCleanup(cleanup);
  }
}
