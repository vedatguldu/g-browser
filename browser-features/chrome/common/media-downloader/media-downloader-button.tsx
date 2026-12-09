/* -*- indent-tabs-mode: nil; js-indent-level: 2 -*-
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

import downloadIcon from "./icons/download.svg?inline";
import i18next from "i18next";
import { createSignal, onCleanup, Show } from "solid-js";
import { addI18nObserver } from "#i18n/config-browser-chrome.ts";
import { detectedMediaItems, scanCurrentTabMedia } from "./index.ts";

function readPrefBool(name: string, fallback = true): boolean {
  try {
    return Services.prefs.getBoolPref(name, fallback);
  } catch {
    return fallback;
  }
}

export function MediaDownloaderPageActionButton() {
  const [baseTooltip, setBaseTooltip] = createSignal(
    i18next.t("media-downloader.tooltip", {
      defaultValue: "Medya İndirici ve Stüdyo",
    }),
  );
  const [foundSuffix, setFoundSuffix] = createSignal(
    i18next.t("media-downloader.found-suffix", {
      defaultValue: "medya bulundu",
    }),
  );
  const [isEnabled, setIsEnabled] = createSignal(
    readPrefBool("floorp.mediadownloader.enabled", true),
  );
  const [showBadge, setShowBadge] = createSignal(
    readPrefBool("floorp.mediadownloader.notify.detected", true),
  );

  const disposeI18n = addI18nObserver(() => {
    setBaseTooltip(
      i18next.t("media-downloader.tooltip", {
        defaultValue: "Medya İndirici ve Stüdyo",
      }),
    );
    setFoundSuffix(
      i18next.t("media-downloader.found-suffix", {
        defaultValue: "medya bulundu",
      }),
    );
  });
  if (typeof disposeI18n === "function") {
    onCleanup(disposeI18n);
  }

  const prefObserver = {
    observe() {
      setIsEnabled(readPrefBool("floorp.mediadownloader.enabled", true));
      setShowBadge(
        readPrefBool("floorp.mediadownloader.notify.detected", true),
      );
    },
  };
  try {
    Services.prefs.addObserver("floorp.mediadownloader.", prefObserver);
    onCleanup(() => {
      try {
        Services.prefs.removeObserver("floorp.mediadownloader.", prefObserver);
      } catch {
        // Ignore shutdown teardown errors
      }
    });
  } catch {
    // Ignore when Services.prefs is unavailable
  }

  const count = () => detectedMediaItems().length;
  const tooltipText = () =>
    count() > 0
      ? `${baseTooltip()} (${count()} ${foundSuffix()})`
      : baseTooltip();

  const togglePanel = (e?: Event) => {
    e?.preventDefault();
    e?.stopPropagation();
    // deno-lint-ignore no-explicit-any
    const panel = document?.getElementById("media-downloader-panel") as any;
    const anchor = document?.getElementById("MediaDownloaderPageAction");
    if (panel && anchor) {
      if (panel.state === "open" || panel.state === "showing") {
        panel.hidePopup();
      } else {
        scanCurrentTabMedia();
        panel.openPopup(anchor, "bottomright topright", 0, 0, false, false);
        setTimeout(() => {
          const firstInteractive = panel.querySelector(
            "button:not([disabled]), input:not([disabled]), [tabindex='0']",
          ) as HTMLElement | null;
          firstInteractive?.focus();
        }, 80);
      }
    }
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
      e.preventDefault();
      e.stopPropagation();
      togglePanel();
    }
  };

  return (
    <Show when={isEnabled()}>
      <xul:hbox
        id="MediaDownloaderPageAction"
        class="urlbar-page-action"
        style={{
          "list-style-image": `url("${downloadIcon}")`,
        }}
        data-found={count() > 0 ? "true" : "false"}
        title={tooltipText()}
        role="button"
        tabindex="0"
        aria-haspopup="dialog"
        aria-expanded="false"
        aria-label={tooltipText()}
        popup="media-downloader-panel"
        onClick={togglePanel}
        onKeyDown={handleKeyDown}
      >
        <xul:image
          id="MediaDownloaderPageAction-image"
          class="urlbar-icon"
          role="presentation"
          aria-hidden="true"
        />
        <Show when={showBadge() && count() > 0}>
          <span class="media-downloader-badge" aria-hidden="true">
            {count()}
          </span>
        </Show>
      </xul:hbox>
    </Show>
  );
}
