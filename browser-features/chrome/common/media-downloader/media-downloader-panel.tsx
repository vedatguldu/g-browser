/* -*- indent-tabs-mode: nil; js-indent-level: 2 -*-
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

import i18next from "i18next";
import { createSignal, For, onCleanup, Show } from "solid-js";
import { addI18nObserver } from "#i18n/config-browser-chrome.ts";
import {
  clearActiveTabMedia,
  detectedMediaItems,
  scanCurrentTabMedia,
} from "./index.ts";
import {
  copyMediaUrlToClipboard,
  downloadMediaItem,
  fileExtensionFor,
  openDownloadManager,
  type MediaItem,
} from "./media-detector.ts";
import {
  runMediaStudioJob,
  type StudioOperation,
  type StudioProgress,
} from "./ffmpeg-studio.ts";

type PanelTab = "downloads" | "studio";
type StudioTool = "mp3" | "trim" | "gif";

export function MediaDownloaderPanel() {
  const [, setLocaleTick] = createSignal(0);
  const t = (key: string, defaultValue: string) => {
    setLocaleTick;
    return i18next.t(key, { defaultValue });
  };

  const disposeI18n = addI18nObserver(() => {
    setLocaleTick((n) => n + 1);
  });
  if (typeof disposeI18n === "function") {
    onCleanup(disposeI18n);
  }

  const [activeTab, setActiveTab] = createSignal<PanelTab>("downloads");
  const [status, setStatus] = createSignal<
    { id: string | null; text: string; announce: string } | null
  >(null);
  const [downloadProgress, setDownloadProgress] = createSignal<
    Record<string, number>
  >({});

  // Studio state (initialized from gbrowser.mediastudio.* preferences)
  const readStudioInt = (pref: string, fallback: number) => {
    try {
      return Services.prefs.getIntPref(pref, fallback);
    } catch {
      return fallback;
    }
  };
  const normalizeBitrate = (val: number): 128 | 192 | 256 | 320 =>
    val === 128 || val === 192 || val === 256 || val === 320 ? val : 192;

  const [selectedMediaId, setSelectedMediaId] = createSignal<string>("");
  const [localFile, setLocalFile] = createSignal<File | null>(null);
  const [studioTool, setStudioTool] = createSignal<StudioTool>("mp3");
  const [mp3Bitrate, setMp3Bitrate] = createSignal<128 | 192 | 256 | 320>(
    normalizeBitrate(readStudioInt("gbrowser.mediastudio.mp3Bitrate", 192)),
  );
  const [startTime, setStartTime] = createSignal("0");
  const [duration, setDuration] = createSignal(
    String(readStudioInt("gbrowser.mediastudio.defaultDuration", 10)),
  );
  const [gifWidth, setGifWidth] = createSignal(
    String(readStudioInt("gbrowser.mediastudio.gifWidth", 480)),
  );
  const [gifFps, setGifFps] = createSignal(
    String(readStudioInt("gbrowser.mediastudio.gifFps", 12)),
  );
  const [studioBusy, setStudioBusy] = createSignal(false);
  const [studioProgress, setStudioProgress] = createSignal<StudioProgress | null>(
    null,
  );

  let statusTimer: ReturnType<typeof setTimeout> | null = null;

  const showTemporaryStatus = (
    next: { id: string | null; text: string; announce: string },
    durationMs = 5000,
  ) => {
    if (statusTimer !== null) {
      clearTimeout(statusTimer);
    }
    setStatus(next);
    statusTimer = setTimeout(() => {
      setStatus(null);
      statusTimer = null;
    }, durationMs);
  };

  onCleanup(() => {
    if (statusTimer !== null) {
      clearTimeout(statusTimer);
      statusTimer = null;
    }
  });

  const onPopupShowing = () => {
    document
      ?.getElementById("MediaDownloaderPageAction")
      ?.setAttribute("aria-expanded", "true");
    setMp3Bitrate(
      normalizeBitrate(readStudioInt("gbrowser.mediastudio.mp3Bitrate", 192)),
    );
    setDuration(
      String(readStudioInt("gbrowser.mediastudio.defaultDuration", 10)),
    );
    setGifWidth(String(readStudioInt("gbrowser.mediastudio.gifWidth", 480)));
    setGifFps(String(readStudioInt("gbrowser.mediastudio.gifFps", 12)));
    scanCurrentTabMedia();
  };

  const onPopupHiding = () => {
    const anchor = document?.getElementById("MediaDownloaderPageAction");
    if (anchor) {
      anchor.setAttribute("aria-expanded", "false");
      anchor.focus();
    }
  };

  const handlePanelKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      // deno-lint-ignore no-explicit-any
      const panel = document?.getElementById("media-downloader-panel") as any;
      panel?.hidePopup?.();
    }
  };

  const handleDownload = async (item: MediaItem) => {
    setDownloadProgress((prev) => ({ ...prev, [item.id]: 1 }));
    const res = await downloadMediaItem(item, (hlsProg) => {
      setDownloadProgress((prev) => ({ ...prev, [item.id]: hlsProg.percent }));
    });
    setDownloadProgress((prev) => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });
    showTemporaryStatus({
      id: item.id,
      text: res.ok
        ? t("media-downloader.started-short", "İndirildi ✓")
        : t("media-downloader.failed-short", "Hata"),
      announce: res.ok
        ? `${item.title} ${t(
            "media-downloader.download-started",
            "indirme işlemi başlatıldı.",
          )}`
        : `${item.title} ${t(
            "media-downloader.download-failed",
            "indirilemedi:",
          )} ${res.error ?? ""}`,
    });
  };

  const handleCopy = (item: MediaItem) => {
    const ok = copyMediaUrlToClipboard(item.url);
    showTemporaryStatus({
      id: null,
      text: "",
      announce: ok
        ? t("media-downloader.copied", "Bağlantı panoya kopyalandı.")
        : t("media-downloader.copy-failed", "Bağlantı kopyalanamadı."),
    });
  };

  const openInNewTab = (url: string) => {
    try {
      // deno-lint-ignore no-explicit-any
      const gBrowser = (globalThis as any).gBrowser;
      if (gBrowser?.addTrustedTab) {
        gBrowser.addTrustedTab(url);
      }
    } catch {
      showTemporaryStatus({
        id: null,
        text: "",
        announce: t(
          "media-downloader.open-tab-failed",
          "Medya yeni sekmede açılamadı.",
        ),
      });
    }
  };

  const openInStudio = (item: MediaItem) => {
    setLocalFile(null);
    setSelectedMediaId(item.id);
    setActiveTab("studio");
  };

  const handleLocalFileChange = (e: Event) => {
    const target = e.currentTarget as HTMLInputElement;
    const file = target.files?.[0] ?? null;
    if (file) {
      setLocalFile(file);
      setSelectedMediaId("");
    }
  };

  const stageLabel = (p: StudioProgress | null): string => {
    if (!p) return "";
    switch (p.stage) {
      case "caching-core":
        return `${t(
          "media-downloader.studio-caching",
          "FFmpeg WebAssembly motoru ilk kullanım için doğrulanıp önbelleğe alınıyor",
        )} (%${p.percent})`;
      case "loading-engine":
        return t(
          "media-downloader.studio-loading",
          "Çevrimdışı FFmpeg motoru başlatılıyor…",
        );
      case "fetching-input":
        return t("media-downloader.studio-fetching", "Kaynak medya okunuyor…");
      case "converting":
        return `${t(
          "media-downloader.studio-converting",
          "Dönüştürülüyor",
        )} (%${p.percent})`;
      case "saving":
        return t(
          "media-downloader.studio-saving",
          "İndirilenler klasörüne kaydediliyor…",
        );
    }
  };

  const handleRunStudio = async () => {
    if (studioBusy()) return;
    const chosenFile = localFile();
    const chosenMedia = detectedMediaItems().find(
      (m) => m.id === selectedMediaId(),
    ) ?? detectedMediaItems()[0];

    if (!chosenFile && !chosenMedia) {
      showTemporaryStatus({
        id: null,
        text: "",
        announce: t(
          "media-downloader.studio-no-source",
          "Lütfen listeden bir medya seçin veya bilgisayarınızdan bir dosya yükleyin.",
        ),
      });
      return;
    }

    let op: StudioOperation;
    const tool = studioTool();
    if (tool === "mp3") {
      op = { kind: "mp3", bitrateKbps: mp3Bitrate() };
    } else if (tool === "trim") {
      op = { kind: "trim", startTime: startTime(), duration: duration() };
    } else {
      op = {
        kind: "gif",
        startTime: startTime(),
        duration: duration(),
        width: Number(gifWidth()) || 480,
        fps: Number(gifFps()) || 12,
      };
    }

    setStudioBusy(true);
    setStudioProgress({ stage: "loading-engine", percent: 2 });

    try {
      let result;
      if (chosenFile) {
        const bytes = new Uint8Array(await chosenFile.arrayBuffer());
        const dotIdx = chosenFile.name.lastIndexOf(".");
        const baseTitle =
          dotIdx > 0 ? chosenFile.name.slice(0, dotIdx) : chosenFile.name;
        const ext = dotIdx > 0 ? chosenFile.name.slice(dotIdx + 1) : "mp4";
        result = await runMediaStudioJob(
          { kind: "bytes", data: bytes, title: baseTitle, inputExt: ext },
          op,
          setStudioProgress,
        );
      } else if (chosenMedia) {
        result = await runMediaStudioJob(
          {
            kind: "url",
            url: chosenMedia.url,
            title: chosenMedia.title,
            inputExt: fileExtensionFor(chosenMedia),
            referrer: chosenMedia.pageUrl,
            isPrivate: chosenMedia.isPrivate,
          },
          op,
          setStudioProgress,
        );
      }

      if (result?.ok) {
        showTemporaryStatus(
          {
            id: null,
            text: "",
            announce: `${t(
              "media-downloader.studio-done",
              "Dönüştürme tamamlandı ve İndirilenler klasörüne kaydedildi:",
            )} ${result.outputPath ?? ""}`,
          },
          7000,
        );
      } else {
        showTemporaryStatus(
          {
            id: null,
            text: "",
            announce: `${t(
              "media-downloader.studio-error",
              "Dönüştürme başarısız:",
            )} ${result?.error ?? ""}`,
          },
          7000,
        );
      }
    } finally {
      setStudioBusy(false);
      setStudioProgress(null);
    }
  };

  return (
    <xul:panel
      id="media-downloader-panel"
      type="arrow"
      role="dialog"
      aria-labelledby="media-panel-title-label"
      position="bottomright topright"
      onPopupShowing={onPopupShowing}
      onPopupHiding={onPopupHiding}
      onKeyDown={handlePanelKeyDown}
    >
      <xul:vbox class="media-panel-box">
        <xul:hbox class="media-panel-header">
          <div class="media-panel-title-group">
            <xul:label id="media-panel-title-label" class="media-panel-title">
              {t("media-downloader.title", "G-Browser Medya İndirici ve Stüdyo")}
            </xul:label>
            <xul:label class="media-panel-count" role="status">
              {detectedMediaItems().length}{" "}
              {t("media-downloader.items-label", "Öğe")}
            </xul:label>
          </div>
          <div class="media-panel-header-actions">
            <Show when={detectedMediaItems().length > 0}>
              <button
                type="button"
                class="media-btn-action"
                onClick={clearActiveTabMedia}
                title={t("media-downloader.clear", "Listeyi Temizle")}
                aria-label={t(
                  "media-downloader.clear-aria",
                  "Algılanan medya listesini temizle",
                )}
              >
                {t("media-downloader.clear-short", "Temizle")}
              </button>
            </Show>
            <button
              type="button"
              class="media-panel-manager-btn"
              onClick={openDownloadManager}
              title={t("media-downloader.manager", "İndirme Yöneticisi (Ctrl+J)")}
              aria-label={t(
                "media-downloader.manager-aria",
                "İndirme Yöneticisini aç (Ctrl+J)",
              )}
            >
              {t("media-downloader.manager-short", "İndirilenler")}
            </button>
          </div>
        </xul:hbox>

        <div
          class="media-panel-tabs"
          role="tablist"
          aria-label={t("media-downloader.tabs-aria", "Medya İndirici Bölümleri")}
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab() === "downloads" ? "true" : "false"}
            class={`media-tab-btn ${activeTab() === "downloads" ? "active" : ""}`}
            onClick={() => setActiveTab("downloads")}
            aria-label={t("media-downloader.tab-downloads", "Algılanan Medyalar")}
          >
            {t("media-downloader.tab-downloads", "Algılanan Medyalar")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab() === "studio" ? "true" : "false"}
            class={`media-tab-btn ${activeTab() === "studio" ? "active" : ""}`}
            onClick={() => setActiveTab("studio")}
            aria-label={t(
              "media-downloader.tab-studio",
              "Medya Stüdyosu (MP3 / Kırp / GIF)",
            )}
          >
            {t("media-downloader.tab-studio", "Medya Stüdyosu (MP3 / Kırp / GIF)")}
          </button>
        </div>

        <div class="media-panel-status" role="status" aria-live="polite">
          {status()?.announce ?? ""}
        </div>

        <Show when={activeTab() === "downloads"}>
          <Show
            when={detectedMediaItems().length > 0}
            fallback={
              <div class="media-empty-state" role="status" tabindex="0">
                {t(
                  "media-downloader.empty",
                  "Bu sayfada henüz medya algılanmadı. Bir video veya ses oynattığınızda burada listelenir. Bilgisayarınızdaki dosyaları dönüştürmek için Medya Stüdyosu sekmesini kullanabilirsiniz.",
                )}
              </div>
            }
          >
            <div class="media-panel-list" role="list">
              <For each={detectedMediaItems()}>
                {(item) => (
                  <div class="media-panel-item" role="listitem">
                    <div class="media-item-info">
                      <span class="media-item-title" title={item.title}>
                        {item.title}
                      </span>
                      <div class="media-item-meta">
                        <span class="media-format-pill">{item.format}</span>
                        <Show when={item.size}>
                          <span class="media-size-pill">{item.size}</span>
                        </Show>
                        <span>
                          {item.type === "video"
                            ? t("media-downloader.type-video", "Video")
                            : item.type === "stream"
                            ? t("media-downloader.type-stream", "Akış")
                            : t("media-downloader.type-audio", "Ses")}
                        </span>
                      </div>
                    </div>
                    <div class="media-item-actions">
                      <button
                        type="button"
                        class="media-btn-action"
                        onClick={() => openInStudio(item)}
                        title={t(
                          "media-downloader.send-studio",
                          "MP3 / Kırp / GIF Stüdyosunda Aç",
                        )}
                        aria-label={`${item.title} ${t(
                          "media-downloader.send-studio",
                          "MP3 / Kırp / GIF Stüdyosunda Aç",
                        )}`}
                      >
                        {t("media-downloader.studio-short", "Dönüştür")}
                      </button>
                      <button
                        type="button"
                        class="media-btn-action"
                        onClick={() => openInNewTab(item.url)}
                        title={t("media-downloader.open-tab", "Yeni Sekmede Aç")}
                        aria-label={`${item.title} ${t(
                          "media-downloader.open-tab",
                          "Yeni Sekmede Aç",
                        )}`}
                      >
                        {t("media-downloader.open-short", "Aç")}
                      </button>
                      <button
                        type="button"
                        class="media-btn-action"
                        onClick={() => handleCopy(item)}
                        title={t("media-downloader.copy-url", "Bağlantıyı Kopyala")}
                        aria-label={`${item.title} ${t(
                          "media-downloader.copy-url",
                          "Bağlantıyı Kopyala",
                        )}`}
                      >
                        {t("media-downloader.copy-short", "Kopyala")}
                      </button>
                      <button
                        type="button"
                        class="media-btn-download"
                        disabled={downloadProgress()[item.id] !== undefined}
                        onClick={() => handleDownload(item)}
                        title={t("media-downloader.download", "İndir")}
                        aria-label={`${item.title} ${t(
                          "media-downloader.download",
                          "İndir",
                        )}`}
                      >
                        {downloadProgress()[item.id] !== undefined
                          ? `%${downloadProgress()[item.id]}`
                          : status()?.id === item.id
                          ? status()?.text
                          : t("media-downloader.download", "İndir")}
                      </button>
                    </div>
                  </div>
                )}
              </For>
            </div>
          </Show>
        </Show>

        <Show when={activeTab() === "studio"}>
          <div class="media-studio-box">
            <div class="media-studio-row">
              <label class="media-studio-label" for="media-studio-source-select">
                {t("media-downloader.studio-source", "Kaynak Medya")}
              </label>
              <div class="media-studio-source-controls">
                <select
                  id="media-studio-source-select"
                  class="media-studio-select"
                  aria-label={t("media-downloader.studio-source", "Kaynak Medya")}
                  value={selectedMediaId()}
                  onChange={(e) => {
                    setLocalFile(null);
                    setSelectedMediaId(e.currentTarget.value);
                  }}
                >
                  <Show
                    when={detectedMediaItems().length > 0}
                    fallback={
                      <option value="">
                        {t(
                          "media-downloader.studio-no-tab-media",
                          "Sekmede algılanan medya yok — dosya seçin",
                        )}
                      </option>
                    }
                  >
                    <For each={detectedMediaItems()}>
                      {(item) => <option value={item.id}>{item.title}</option>}
                    </For>
                  </Show>
                </select>
                <input
                  id="media-studio-local-file-input"
                  type="file"
                  accept="video/*,audio/*,.mkv,.webm,.mp4,.mov,.avi,.flv,.ts"
                  style={{ display: "none" }}
                  aria-label={t(
                    "media-downloader.studio-pick-file",
                    "Bilgisayardan medya dosyası seç",
                  )}
                  onChange={handleLocalFileChange}
                />
                <button
                  type="button"
                  class="media-btn-action"
                  onClick={() =>
                    (
                      document?.getElementById(
                        "media-studio-local-file-input",
                      ) as HTMLInputElement | null
                    )?.click()
                  }
                  aria-label={t(
                    "media-downloader.studio-pick-file",
                    "Bilgisayardan medya dosyası seç",
                  )}
                >
                  {t("media-downloader.studio-pick-btn", "Dosya Seç…")}
                </button>
              </div>
              <Show when={localFile()}>
                <div class="media-studio-file-chip" role="status">
                  {t("media-downloader.studio-selected-file", "Seçilen dosya:")}{" "}
                  <strong>{localFile()?.name}</strong>
                </div>
              </Show>
            </div>

            <div
              class="media-studio-tools"
              role="radiogroup"
              aria-label={t("media-downloader.studio-operation", "Dönüştürme İşlemi")}
            >
              <button
                type="button"
                role="radio"
                aria-checked={studioTool() === "mp3" ? "true" : "false"}
                class={`media-tool-chip ${studioTool() === "mp3" ? "active" : ""}`}
                onClick={() => setStudioTool("mp3")}
                aria-label={t("media-downloader.tool-mp3", "MP3 Ses Çıkar")}
              >
                {t("media-downloader.tool-mp3", "MP3 Ses Çıkar")}
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={studioTool() === "trim" ? "true" : "false"}
                class={`media-tool-chip ${studioTool() === "trim" ? "active" : ""}`}
                onClick={() => setStudioTool("trim")}
                aria-label={t("media-downloader.tool-trim", "Videoyu Kırp")}
              >
                {t("media-downloader.tool-trim", "Videoyu Kırp")}
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={studioTool() === "gif" ? "true" : "false"}
                class={`media-tool-chip ${studioTool() === "gif" ? "active" : ""}`}
                onClick={() => setStudioTool("gif")}
                aria-label={t("media-downloader.tool-gif", "GIF Oluştur")}
              >
                {t("media-downloader.tool-gif", "GIF Oluştur")}
              </button>
            </div>

            <Show when={studioTool() === "mp3"}>
              <div class="media-studio-grid">
                <div class="media-studio-field">
                  <label class="media-studio-label" for="media-mp3-bitrate">
                    {t("media-downloader.mp3-bitrate", "MP3 Ses Kalitesi")}
                  </label>
                  <select
                    id="media-mp3-bitrate"
                    class="media-studio-select"
                    aria-label={t("media-downloader.mp3-bitrate", "MP3 Ses Kalitesi")}
                    value={String(mp3Bitrate())}
                    onChange={(e) =>
                      setMp3Bitrate(
                        Number(e.currentTarget.value) as 128 | 192 | 256 | 320,
                      )
                    }
                  >
                    <option value="128">128 kbps (Standart)</option>
                    <option value="192">192 kbps (Önerilen)</option>
                    <option value="256">256 kbps (Yüksek)</option>
                    <option value="320">320 kbps (Stüdyo)</option>
                  </select>
                </div>
              </div>
            </Show>

            <Show when={studioTool() === "trim" || studioTool() === "gif"}>
              <div class="media-studio-grid">
                <div class="media-studio-field">
                  <label class="media-studio-label" for="media-trim-start">
                    {t("media-downloader.start-time", "Başlangıç (sn veya dk:sn)")}
                  </label>
                  <input
                    id="media-trim-start"
                    type="text"
                    class="media-studio-input"
                    aria-label={t(
                      "media-downloader.start-time",
                      "Başlangıç (sn veya dk:sn)",
                    )}
                    value={startTime()}
                    onInput={(e) => setStartTime(e.currentTarget.value)}
                  />
                </div>
                <div class="media-studio-field">
                  <label class="media-studio-label" for="media-trim-duration">
                    {t("media-downloader.duration", "Süre (saniye)")}
                  </label>
                  <input
                    id="media-trim-duration"
                    type="text"
                    class="media-studio-input"
                    aria-label={t("media-downloader.duration", "Süre (saniye)")}
                    value={duration()}
                    onInput={(e) => setDuration(e.currentTarget.value)}
                  />
                </div>
              </div>
            </Show>

            <Show when={studioTool() === "gif"}>
              <div class="media-studio-grid">
                <div class="media-studio-field">
                  <label class="media-studio-label" for="media-gif-width">
                    {t("media-downloader.gif-width", "Genişlik (px)")}
                  </label>
                  <input
                    id="media-gif-width"
                    type="number"
                    min="120"
                    max="1280"
                    class="media-studio-input"
                    aria-label={t("media-downloader.gif-width", "Genişlik (px)")}
                    value={gifWidth()}
                    onInput={(e) => setGifWidth(e.currentTarget.value)}
                  />
                </div>
                <div class="media-studio-field">
                  <label class="media-studio-label" for="media-gif-fps">
                    {t("media-downloader.gif-fps", "Kare Hızı (FPS)")}
                  </label>
                  <input
                    id="media-gif-fps"
                    type="number"
                    min="4"
                    max="30"
                    class="media-studio-input"
                    aria-label={t("media-downloader.gif-fps", "Kare Hızı (FPS)")}
                    value={gifFps()}
                    onInput={(e) => setGifFps(e.currentTarget.value)}
                  />
                </div>
              </div>
            </Show>

            <Show when={studioBusy()}>
              <div class="media-studio-progress-wrap" role="status" aria-live="polite">
                <div class="media-studio-progress-text">
                  {stageLabel(studioProgress())}
                </div>
                <progress
                  class="media-studio-progress"
                  max="100"
                  value={studioProgress()?.percent ?? 0}
                  aria-label={t(
                    "media-downloader.studio-progress-aria",
                    "Medya dönüştürme ilerlemesi",
                  )}
                />
              </div>
            </Show>

            <button
              type="button"
              class="media-studio-submit-btn"
              disabled={studioBusy()}
              onClick={handleRunStudio}
              aria-label={t(
                "media-downloader.studio-run",
                "Çevrimdışı Dönüştür ve Kaydet",
              )}
            >
              {studioBusy()
                ? t("media-downloader.studio-running", "İşleniyor…")
                : t(
                    "media-downloader.studio-run",
                    "Çevrimdışı Dönüştür ve Kaydet",
                  )}
            </button>
          </div>
        </Show>
      </xul:vbox>
    </xul:panel>
  );
}
