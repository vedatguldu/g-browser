/* -*- indent-tabs-mode: nil; js-indent-level: 2 -*-
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

import readerIcon from "./icons/reader.svg?inline";
import i18next from "i18next";
import { createSignal, onCleanup } from "solid-js";
import { addI18nObserver } from "#i18n/config-browser-chrome.ts";
import { activeArticle } from "./reader-service.ts";

export function ReaderClipperButton() {
  const [label, setLabel] = createSignal(
    i18next.t("reader-clipper.tooltip", {
      defaultValue: "G-Browser Okuma Modu ve Web Kırpıcı",
    }),
  );

  const disposeI18n = addI18nObserver(() => {
    setLabel(
      i18next.t("reader-clipper.tooltip", {
        defaultValue: "G-Browser Okuma Modu ve Web Kırpıcı",
      }),
    );
  });
  if (typeof disposeI18n === "function") {
    onCleanup(disposeI18n);
  }

  const togglePanel = (e?: Event) => {
    e?.preventDefault();
    e?.stopPropagation();
    // deno-lint-ignore no-explicit-any
    const panel = document?.getElementById("reader-clipper-panel") as any;
    const anchor = document?.getElementById("ReaderClipperPageAction");
    if (panel && anchor) {
      if (panel.state === "open" || panel.state === "showing") {
        panel.hidePopup();
      } else {
        panel.openPopup(anchor, "bottomright topright", 0, 0, false, false);
        setTimeout(() => {
          const first = panel.querySelector(
            "button:not([disabled])",
          ) as HTMLElement | null;
          first?.focus();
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
    <xul:hbox
      id="ReaderClipperPageAction"
      class="urlbar-page-action"
      style={{ "list-style-image": `url("${readerIcon}")` }}
      data-active={activeArticle() ? "true" : "false"}
      title={label()}
      role="button"
      tabindex="0"
      aria-haspopup="dialog"
      aria-expanded="false"
      aria-pressed={activeArticle() ? "true" : "false"}
      aria-label={label()}
      popup="reader-clipper-panel"
      onClick={togglePanel}
      onKeyDown={handleKeyDown}
    >
      <xul:image
        id="ReaderClipperPageAction-image"
        class="urlbar-icon"
        role="presentation"
        aria-hidden="true"
      />
    </xul:hbox>
  );
}
