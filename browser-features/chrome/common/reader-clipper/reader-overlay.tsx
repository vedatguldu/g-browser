/* -*- indent-tabs-mode: nil; js-indent-level: 2 -*-
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

import i18next from "i18next";
import { createMemo, createSignal, onCleanup, Show } from "solid-js";
import { addI18nObserver } from "#i18n/config-browser-chrome.ts";
import {
  activeArticle,
  buildSandboxedReaderSrcDoc,
  clipActiveTabToNotes,
  closeReaderMode,
  exportArticleAsMarkdownFile,
  READER_PREFS,
  type ReaderFont,
  type ReaderTheme,
  readReaderStylePrefs,
  stopSpeechSynthesis,
} from "./reader-service.ts";

export function ReaderModeOverlay() {
  const [, setLocaleTick] = createSignal(0);
  const t = (key: string, defaultValue: string) => {
    setLocaleTick;
    return i18next.t(key, { defaultValue });
  };

  const disposeI18n = addI18nObserver(() => setLocaleTick((n) => n + 1));
  if (typeof disposeI18n === "function") {
    onCleanup(disposeI18n);
  }

  const [style, setStyle] = createSignal(readReaderStylePrefs());
  const [speaking, setSpeaking] = createSignal(false);
  const [banner, setBanner] = createSignal("");

  const prefObs = {
    observe() {
      setStyle(readReaderStylePrefs());
    },
  };
  try {
    Services.prefs.addObserver(READER_PREFS.branch, prefObs);
    onCleanup(() => {
      try {
        Services.prefs.removeObserver(READER_PREFS.branch, prefObs);
      } catch {
        // Ignore
      }
      stopSpeechSynthesis();
    });
  } catch {
    // Ignore
  }

  const updateTheme = (theme: ReaderTheme) => {
    Services.prefs.setStringPref(READER_PREFS.theme, theme);
    setStyle(readReaderStylePrefs());
  };

  const updateFont = (font: ReaderFont) => {
    Services.prefs.setStringPref(READER_PREFS.fontFamily, font);
    setStyle(readReaderStylePrefs());
  };

  const changeFontSize = (delta: number) => {
    const next = Math.max(14, Math.min(28, style().fontSize + delta));
    Services.prefs.setIntPref(READER_PREFS.fontSize, next);
    setStyle(readReaderStylePrefs());
  };

  const toggleReadAloud = () => {
    const art = activeArticle();
    if (!art) return;
    if (speaking()) {
      stopSpeechSynthesis();
      setSpeaking(false);
      return;
    }
    try {
      stopSpeechSynthesis();
      const plainText = `${art.title}. ${(art.contentMarkdown || art.contentHtml)
        .replace(/[#*_`>\[\]()]/g, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim()}`;
      const utter = new SpeechSynthesisUtterance(plainText.slice(0, 24000));
      utter.onend = () => setSpeaking(false);
      utter.onerror = () => setSpeaking(false);
      globalThis.speechSynthesis?.speak(utter);
      setSpeaking(true);
    } catch {
      setBanner(
        t(
          "reader-clipper.tts-unavailable",
          "İşletim sistemi sesli okuma motoru kullanılamıyor.",
        ),
      );
    }
  };

  const handleClip = async () => {
    const res = await clipActiveTabToNotes();
    setBanner(
      res.ok
        ? t("reader-clipper.clipped", "Notlara kaydedildi ✓")
        : res.error ?? t("reader-clipper.failed", "Kaydedilemedi."),
    );
  };

  const handleDownloadMd = async () => {
    const res = await exportArticleAsMarkdownFile(activeArticle());
    setBanner(
      res.ok
        ? t("reader-clipper.exported-short", "Markdown indirildi ✓")
        : res.error ?? t("reader-clipper.failed", "İndirilemedi."),
    );
  };

  const srcDoc = createMemo(() => {
    const art = activeArticle();
    if (!art) return "";
    return buildSandboxedReaderSrcDoc(art, style());
  });

  return (
    <Show when={activeArticle()}>
      <div
        id="gbrowser-reader-overlay"
        class="gbrowser-reader-overlay"
        role="region"
        aria-label={t("reader-clipper.reader-region", "G-Browser Okuma Modu")}
        onKeyDown={(e: KeyboardEvent) => {
          if (e.key === "Escape") closeReaderMode();
        }}
      >
        <div
          class="gbrowser-reader-toolbar"
          role="toolbar"
          aria-label={t(
            "reader-clipper.toolbar-aria",
            "Okuma Modu Görünüm ve Kayıt Araçları",
          )}
        >
          <div class="gbrowser-reader-group">
            <button
              type="button"
              class={`gbrowser-reader-btn ${style().theme === "light" ? "active" : ""}`}
              onClick={() => updateTheme("light")}
              aria-label={t("reader-clipper.theme-light", "Açık Tema")}
            >
              {t("reader-clipper.theme-light", "Açık")}
            </button>
            <button
              type="button"
              class={`gbrowser-reader-btn ${style().theme === "sepia" ? "active" : ""}`}
              onClick={() => updateTheme("sepia")}
              aria-label={t("reader-clipper.theme-sepia", "Sepya Tema")}
            >
              {t("reader-clipper.theme-sepia", "Sepya")}
            </button>
            <button
              type="button"
              class={`gbrowser-reader-btn ${style().theme === "dark" ? "active" : ""}`}
              onClick={() => updateTheme("dark")}
              aria-label={t("reader-clipper.theme-dark", "Karanlık Tema")}
            >
              {t("reader-clipper.theme-dark", "Karanlık")}
            </button>
          </div>

          <div class="gbrowser-reader-group">
            <button
              type="button"
              class={`gbrowser-reader-btn ${style().fontFamily === "sans" ? "active" : ""}`}
              onClick={() => updateFont("sans")}
              aria-label="Sans-serif yazı tipi"
            >
              Sans
            </button>
            <button
              type="button"
              class={`gbrowser-reader-btn ${style().fontFamily === "serif" ? "active" : ""}`}
              onClick={() => updateFont("serif")}
              aria-label="Serif yazı tipi"
            >
              Serif
            </button>
            <button
              type="button"
              class="gbrowser-reader-btn"
              onClick={() => changeFontSize(-2)}
              aria-label={t("reader-clipper.font-smaller", "Yazıyı Küçült")}
            >
              A-
            </button>
            <span class="gbrowser-reader-fontsize">{style().fontSize}px</span>
            <button
              type="button"
              class="gbrowser-reader-btn"
              onClick={() => changeFontSize(2)}
              aria-label={t("reader-clipper.font-larger", "Yazıyı Büyüt")}
            >
              A+
            </button>
          </div>

          <div class="gbrowser-reader-group">
            <button
              type="button"
              class={`gbrowser-reader-btn ${speaking() ? "active" : ""}`}
              aria-pressed={speaking() ? "true" : "false"}
              onClick={toggleReadAloud}
              aria-label={
                speaking()
                  ? t("reader-clipper.tts-stop", "Sesli Okumayı Durdur")
                  : t("reader-clipper.tts-start", "Sesli Oku")
              }
            >
              {speaking()
                ? t("reader-clipper.tts-stop", "Durdur")
                : t("reader-clipper.tts-start", "Sesli Oku")}
            </button>
            <button
              type="button"
              class="gbrowser-reader-btn primary"
              onClick={handleClip}
              aria-label={t(
                "reader-clipper.clip-to-notes",
                "Notlarıma Kaydet",
              )}
            >
              {t("reader-clipper.save-note-short", "Notlara Kaydet")}
            </button>
            <button
              type="button"
              class="gbrowser-reader-btn"
              onClick={handleDownloadMd}
              aria-label={t("reader-clipper.download-md", "Markdown İndir")}
            >
              .MD
            </button>
            <button
              type="button"
              class="gbrowser-reader-btn danger"
              onClick={closeReaderMode}
              aria-label={t("reader-clipper.close-reader", "Okuma Modunu Kapat")}
            >
              {t("reader-clipper.close-short", "Kapat (Esc)")}
            </button>
          </div>
        </div>

        <Show when={banner().length > 0}>
          <div class="gbrowser-reader-banner" role="status" aria-live="polite">
            {banner()}
          </div>
        </Show>

        <iframe
          class="gbrowser-reader-frame"
          sandbox=""
          title={activeArticle()?.title || "Okuma Görünümü"}
          srcdoc={srcDoc()}
        />
      </div>
    </Show>
  );
}
