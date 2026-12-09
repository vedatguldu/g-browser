/* -*- indent-tabs-mode: nil; js-indent-level: 2 -*-
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

import i18next from "i18next";
import { createSignal, onCleanup, Show } from "solid-js";
import { addI18nObserver } from "#i18n/config-browser-chrome.ts";
import {
  getActiveTabHostname,
  isSiteExcluded,
  readSmartDarkModeSnapshot,
  resetSmartDarkThemePrefs,
  SMART_DARK_PREFS,
  toggleSiteExclusion,
} from "./dark-mode-state.ts";

export function SmartDarkModePanel() {
  const [, setLocaleTick] = createSignal(0);
  const t = (key: string, defaultValue: string) => {
    setLocaleTick;
    return i18next.t(key, { defaultValue });
  };

  const disposeI18n = addI18nObserver(() => setLocaleTick((n) => n + 1));
  if (typeof disposeI18n === "function") {
    onCleanup(disposeI18n);
  }

  const [snapshot, setSnapshot] = createSignal(readSmartDarkModeSnapshot());
  const [hostname, setHostname] = createSignal("");

  const refreshState = () => {
    setSnapshot(readSmartDarkModeSnapshot());
    setHostname(getActiveTabHostname());
  };

  const prefObs = {
    observe() {
      setSnapshot(readSmartDarkModeSnapshot());
    },
  };
  try {
    Services.prefs.addObserver(SMART_DARK_PREFS.branch, prefObs);
    onCleanup(() => {
      try {
        Services.prefs.removeObserver(SMART_DARK_PREFS.branch, prefObs);
      } catch {
        // Ignore shutdown errors
      }
    });
  } catch {
    // Ignore
  }

  const onPopupShowing = () => {
    document
      ?.getElementById("SmartDarkModePageAction")
      ?.setAttribute("aria-expanded", "true");
    refreshState();
  };

  const onPopupHiding = () => {
    const anchor = document?.getElementById("SmartDarkModePageAction");
    if (anchor) {
      anchor.setAttribute("aria-expanded", "false");
      anchor.focus();
    }
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      // deno-lint-ignore no-explicit-any
      const panel = document?.getElementById("smart-dark-mode-panel") as any;
      panel?.hidePopup?.();
    }
  };

  const currentModeState = (): "off" | "on" | "system" => {
    const s = snapshot();
    if (s.enabled) return "on";
    if (s.followSystem) return "system";
    return "off";
  };

  const setGlobalState = (state: "off" | "on" | "system") => {
    Services.prefs.setBoolPref(SMART_DARK_PREFS.enabled, state === "on");
    Services.prefs.setBoolPref(
      SMART_DARK_PREFS.followSystem,
      state === "system",
    );
  };

  const siteExcluded = () =>
    isSiteExcluded(hostname(), snapshot().disabledSites);

  const handleToggleSite = () => {
    const host = hostname();
    if (!host) return;
    const next = toggleSiteExclusion(host, snapshot().disabledSites);
    Services.prefs.setStringPref(
      SMART_DARK_PREFS.disabledSites,
      JSON.stringify(next),
    );
  };

  return (
    <xul:panel
      id="smart-dark-mode-panel"
      type="arrow"
      role="dialog"
      aria-labelledby="smart-dark-title"
      position="bottomright topright"
      onPopupShowing={onPopupShowing}
      onPopupHiding={onPopupHiding}
      onKeyDown={handleKeyDown}
    >
      <xul:vbox class="smart-dark-box">
        <div class="smart-dark-header">
          <xul:label id="smart-dark-title" class="smart-dark-title">
            {t("smart-dark-mode.title", "G-Browser Akıllı Karanlık Mod")}
          </xul:label>
          <button
            type="button"
            class="smart-dark-reset-btn"
            onClick={resetSmartDarkThemePrefs}
            aria-label={t(
              "smart-dark-mode.reset-aria",
              "Kontrast ve renk ayarlarını varsayılana sıfırla",
            )}
          >
            {t("smart-dark-mode.reset", "Sıfırla")}
          </button>
        </div>

        <div
          class="smart-dark-mode-group"
          role="radiogroup"
          aria-label={t("smart-dark-mode.state-group", "Çalışma Modu")}
        >
          <button
            type="button"
            role="radio"
            aria-checked={currentModeState() === "off" ? "true" : "false"}
            class={`smart-dark-chip ${currentModeState() === "off" ? "active" : ""}`}
            onClick={() => setGlobalState("off")}
            aria-label={t("smart-dark-mode.off", "Kapalı")}
          >
            {t("smart-dark-mode.off", "Kapalı")}
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={currentModeState() === "on" ? "true" : "false"}
            class={`smart-dark-chip ${currentModeState() === "on" ? "active" : ""}`}
            onClick={() => setGlobalState("on")}
            aria-label={t("smart-dark-mode.on", "Açık")}
          >
            {t("smart-dark-mode.on", "Açık")}
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={currentModeState() === "system" ? "true" : "false"}
            class={`smart-dark-chip ${currentModeState() === "system" ? "active" : ""}`}
            onClick={() => setGlobalState("system")}
            aria-label={t("smart-dark-mode.system", "Sistem")}
          >
            {t("smart-dark-mode.system", "Sistem")}
          </button>
        </div>

        <Show when={hostname().length > 0}>
          <div class="smart-dark-site-row">
            <span class="smart-dark-site-host" title={hostname()}>
              {hostname()}
            </span>
            <button
              type="button"
              class={`smart-dark-site-btn ${siteExcluded() ? "excluded" : "enabled"}`}
              aria-pressed={siteExcluded() ? "false" : "true"}
              onClick={handleToggleSite}
              aria-label={
                siteExcluded()
                  ? `${hostname()} ${t(
                      "smart-dark-mode.enable-for-site",
                      "sitesinde karanlık modu etkinleştir",
                    )}`
                  : `${hostname()} ${t(
                      "smart-dark-mode.disable-for-site",
                      "sitesinde karanlık modu devre dışı bırak",
                    )}`
              }
            >
              {siteExcluded()
                ? t("smart-dark-mode.site-disabled", "Bu Sitede Kapalı")
                : t("smart-dark-mode.site-enabled", "Bu Sitede Etkin")}
            </button>
          </div>
        </Show>

        <div
          class="smart-dark-scheme-row"
          role="radiogroup"
          aria-label={t("smart-dark-mode.scheme", "Görünüm Paleti")}
        >
          <button
            type="button"
            role="radio"
            aria-checked={snapshot().theme.mode === 1 ? "true" : "false"}
            class={`smart-dark-chip ${snapshot().theme.mode === 1 ? "active" : ""}`}
            onClick={() => Services.prefs.setIntPref(SMART_DARK_PREFS.mode, 1)}
            aria-label={t("smart-dark-mode.scheme-dark", "Karanlık Tema")}
          >
            {t("smart-dark-mode.scheme-dark", "Karanlık")}
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={snapshot().theme.mode === 0 ? "true" : "false"}
            class={`smart-dark-chip ${snapshot().theme.mode === 0 ? "active" : ""}`}
            onClick={() => Services.prefs.setIntPref(SMART_DARK_PREFS.mode, 0)}
            aria-label={t("smart-dark-mode.scheme-dim", "Yumuşak Açık / Loş")}
          >
            {t("smart-dark-mode.scheme-dim", "Yumuşak Loş")}
          </button>
        </div>

        <div class="smart-dark-sliders">
          <div class="smart-dark-slider-row">
            <div class="smart-dark-slider-head">
              <label for="smart-dark-brightness">
                {t("smart-dark-mode.brightness", "Parlaklık")}
              </label>
              <span>%{snapshot().theme.brightness}</span>
            </div>
            <input
              id="smart-dark-brightness"
              type="range"
              min="50"
              max="150"
              step="5"
              aria-label={t("smart-dark-mode.brightness", "Parlaklık")}
              value={String(snapshot().theme.brightness)}
              onInput={(e) =>
                Services.prefs.setIntPref(
                  SMART_DARK_PREFS.brightness,
                  Number(e.currentTarget.value),
                )
              }
            />
          </div>

          <div class="smart-dark-slider-row">
            <div class="smart-dark-slider-head">
              <label for="smart-dark-contrast">
                {t("smart-dark-mode.contrast", "Kontrast")}
              </label>
              <span>%{snapshot().theme.contrast}</span>
            </div>
            <input
              id="smart-dark-contrast"
              type="range"
              min="50"
              max="150"
              step="5"
              aria-label={t("smart-dark-mode.contrast", "Kontrast")}
              value={String(snapshot().theme.contrast)}
              onInput={(e) =>
                Services.prefs.setIntPref(
                  SMART_DARK_PREFS.contrast,
                  Number(e.currentTarget.value),
                )
              }
            />
          </div>

          <div class="smart-dark-slider-row">
            <div class="smart-dark-slider-head">
              <label for="smart-dark-sepia">
                {t("smart-dark-mode.sepia", "Sepya (Göz Konforu)")}
              </label>
              <span>%{snapshot().theme.sepia}</span>
            </div>
            <input
              id="smart-dark-sepia"
              type="range"
              min="0"
              max="100"
              step="5"
              aria-label={t("smart-dark-mode.sepia", "Sepya (Göz Konforu)")}
              value={String(snapshot().theme.sepia)}
              onInput={(e) =>
                Services.prefs.setIntPref(
                  SMART_DARK_PREFS.sepia,
                  Number(e.currentTarget.value),
                )
              }
            />
          </div>

          <div class="smart-dark-slider-row">
            <div class="smart-dark-slider-head">
              <label for="smart-dark-grayscale">
                {t("smart-dark-mode.grayscale", "Gri Tonlama")}
              </label>
              <span>%{snapshot().theme.grayscale}</span>
            </div>
            <input
              id="smart-dark-grayscale"
              type="range"
              min="0"
              max="100"
              step="5"
              aria-label={t("smart-dark-mode.grayscale", "Gri Tonlama")}
              value={String(snapshot().theme.grayscale)}
              onInput={(e) =>
                Services.prefs.setIntPref(
                  SMART_DARK_PREFS.grayscale,
                  Number(e.currentTarget.value),
                )
              }
            />
          </div>
        </div>
      </xul:vbox>
    </xul:panel>
  );
}
