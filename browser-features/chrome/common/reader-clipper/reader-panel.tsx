/* -*- indent-tabs-mode: nil; js-indent-level: 2 -*-
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

import i18next from "i18next";
import { createSignal, onCleanup, Show } from "solid-js";
import { addI18nObserver } from "#i18n/config-browser-chrome.ts";
import {
  activeArticle,
  clipActiveTabToNotes,
  closeReaderMode,
  exportArticleAsMarkdownFile,
  openGBrowserNotesTab,
  openReaderModeForActiveTab,
} from "./reader-service.ts";

export function ReaderClipperPanel() {
  const [, setLocaleTick] = createSignal(0);
  const t = (key: string, defaultValue: string) => {
    setLocaleTick;
    return i18next.t(key, { defaultValue });
  };

  const disposeI18n = addI18nObserver(() => setLocaleTick((n) => n + 1));
  if (typeof disposeI18n === "function") {
    onCleanup(disposeI18n);
  }

  const [busy, setBusy] = createSignal(false);
  const [message, setMessage] = createSignal("");

  const hidePopup = () => {
    // deno-lint-ignore no-explicit-any
    const panel = document?.getElementById("reader-clipper-panel") as any;
    panel?.hidePopup?.();
  };

  const onPopupShowing = () => {
    document
      ?.getElementById("ReaderClipperPageAction")
      ?.setAttribute("aria-expanded", "true");
    setMessage("");
  };

  const onPopupHiding = () => {
    const anchor = document?.getElementById("ReaderClipperPageAction");
    if (anchor) {
      anchor.setAttribute("aria-expanded", "false");
    }
  };

  const handleToggleReader = async () => {
    if (busy()) return;
    if (activeArticle()) {
      closeReaderMode();
      hidePopup();
      return;
    }
    setBusy(true);
    setMessage(t("reader-clipper.extracting", "Makale temizleniyor…"));
    try {
      const res = await openReaderModeForActiveTab();
      if (res.ok) {
        hidePopup();
      } else {
        setMessage(res.error ?? t("reader-clipper.failed", "İçerik ayıklanamadı."));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleClipToNotes = async () => {
    if (busy()) return;
    setBusy(true);
    setMessage(t("reader-clipper.clipping", "Notlara kaydediliyor…"));
    try {
      const res = await clipActiveTabToNotes();
      if (res.ok) {
        setMessage(
          `${t("reader-clipper.clipped", "Notlara kaydedildi ✓")} (${
            res.title ?? ""
          })`,
        );
      } else {
        setMessage(res.error ?? t("reader-clipper.failed", "Kaydedilemedi."));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleExportMarkdown = async () => {
    if (busy()) return;
    setBusy(true);
    setMessage(t("reader-clipper.exporting", "Markdown hazırlanıyor…"));
    try {
      const res = await exportArticleAsMarkdownFile();
      if (res.ok) {
        setMessage(
          `${t("reader-clipper.exported", "İndirilenler klasörüne kaydedildi:")} ${
            res.path ?? ""
          }`,
        );
      } else {
        setMessage(res.error ?? t("reader-clipper.failed", "Dışa aktarılamadı."));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <xul:panel
      id="reader-clipper-panel"
      type="arrow"
      role="dialog"
      aria-labelledby="reader-clipper-title"
      position="bottomright topright"
      onPopupShowing={onPopupShowing}
      onPopupHiding={onPopupHiding}
      onKeyDown={(e: KeyboardEvent) => {
        if (e.key === "Escape") hidePopup();
      }}
    >
      <xul:vbox class="reader-clipper-box">
        <xul:label id="reader-clipper-title" class="reader-clipper-title">
          {t("reader-clipper.title", "Okuma Modu & Web Kırpıcı")}
        </xul:label>

        <div class="reader-clipper-actions">
          <button
            type="button"
            class="reader-clipper-primary-btn"
            aria-disabled={busy() ? "true" : "false"}
            aria-busy={busy() ? "true" : "false"}
            aria-pressed={activeArticle() ? "true" : "false"}
            onClick={handleToggleReader}
            aria-label={
              activeArticle()
                ? t("reader-clipper.close-reader", "Okuma Modunu Kapat")
                : t("reader-clipper.open-reader", "Gelişmiş Okuma Modunda Aç")
            }
          >
            {activeArticle()
              ? t("reader-clipper.close-reader", "Okuma Modunu Kapat")
              : t("reader-clipper.open-reader", "Gelişmiş Okuma Modunda Aç")}
          </button>

          <button
            type="button"
            class="reader-clipper-secondary-btn"
            aria-disabled={busy() ? "true" : "false"}
            aria-busy={busy() ? "true" : "false"}
            onClick={handleClipToNotes}
            aria-label={t(
              "reader-clipper.clip-to-notes",
              "Sayfayı G-Browser Notlarıma Kırp",
            )}
          >
            {t("reader-clipper.clip-to-notes", "Sayfayı Notlarıma Kırp")}
          </button>

          <button
            type="button"
            class="reader-clipper-secondary-btn"
            aria-disabled={busy() ? "true" : "false"}
            aria-busy={busy() ? "true" : "false"}
            onClick={handleExportMarkdown}
            aria-label={t(
              "reader-clipper.download-md",
              "Temiz Markdown (.md) Olarak İndir",
            )}
          >
            {t("reader-clipper.download-md", "Temiz Markdown (.md) İndir")}
          </button>

          <button
            type="button"
            class="reader-clipper-secondary-btn"
            onClick={() => {
              hidePopup();
              openGBrowserNotesTab();
            }}
            aria-label={t(
              "reader-clipper.open-notes-studio",
              "Zengin Not Stüdyosunu Aç",
            )}
          >
            {t("reader-clipper.open-notes-studio", "Zengin Not Stüdyosunu Aç")}
          </button>
        </div>

        <Show when={message().length > 0}>
          <div class="reader-clipper-status" role="status" aria-live="polite">
            {message()}
          </div>
        </Show>
      </xul:vbox>
    </xul:panel>
  );
}
