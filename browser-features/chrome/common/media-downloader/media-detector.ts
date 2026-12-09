/* -*- indent-tabs-mode: nil; js-indent-level: 2 -*-
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

import {
  downloadHlsStreamToBytes,
  type HlsDownloadProgress,
} from "./hls-downloader.ts";
import { deduplicateTargetFilePath } from "./ffmpeg-studio.ts";

export interface MediaItem {
  id: string;
  dedupeKey: string;
  url: string;
  pageUrl?: string;
  isPrivate?: boolean;
  title: string;
  type: "video" | "audio" | "stream";
  format: string;
  size?: string;
  browserId?: number;
  timestamp: number;
}

export interface TabBrowser {
  browserId?: number;
  contentTitle?: string;
  currentURI?: { spec?: string };
  contentPrincipal?: { originAttributes?: { privateBrowsingId?: number } };
}

export interface GBrowserLike {
  browsers?: TabBrowser[];
  selectedBrowser?: TabBrowser;
  getTabForBrowser?: (b: TabBrowser) => { label?: string } | null;
}

interface ChannelLike {
  URI?: { spec?: string };
  contentType?: string;
  contentLength?: number;
  responseStatus?: number;
  browserId?: number;
  loadInfo?: { browsingContextID?: number };
}

const LOG_PREFIX = "[MediaDetector]";
const MAX_ITEMS_PER_TAB = 50;
const MIN_MEDIA_BYTES = 24 * 1024;

const DISTINGUISHING_QUERY_PARAMS = new Set([
  "id",
  "v",
  "video",
  "video_id",
  "videoid",
  "clip",
  "file",
  "filename",
  "media",
  "media_id",
  "itag",
  "quality",
  "res",
  "resolution",
  "format",
  "stream",
]);

const MIME_SUBTYPE_MAP: Record<string, string> = {
  mpeg: "MP3",
  mp3: "MP3",
  "x-mp3": "MP3",
  mp4: "MP4",
  "x-m4v": "M4V",
  "x-m4a": "M4A",
  "mp4a-latm": "M4A",
  quicktime: "MOV",
  "x-matroska": "MKV",
  webm: "WEBM",
  ogg: "OGG",
  vorbis: "OGG",
  opus: "OPUS",
  wav: "WAV",
  "x-wav": "WAV",
  wave: "WAV",
  flac: "FLAC",
  "x-flac": "FLAC",
  aac: "AAC",
  "x-flv": "FLV",
  "x-msvideo": "AVI",
  mp2t: "TS",
};

const mediaByBrowser = new Map<number, MediaItem[]>();
const lastPageUrlByBrowser = new Map<number, string>();
const registeredGBrowsers = new Set<GBrowserLike>();
let mediaUpdateListeners: Array<(browserId?: number) => void> = [];
let observerRegistered = false;
let itemCounter = 0;

export function addMediaUpdateListener(
  listener: (browserId?: number) => void,
): () => void {
  mediaUpdateListeners.push(listener);
  return () => {
    mediaUpdateListeners = mediaUpdateListeners.filter((l) => l !== listener);
  };
}

function notifyMediaUpdated(browserId?: number): void {
  for (const listener of mediaUpdateListeners) {
    try {
      listener(browserId);
    } catch (e) {
      console.warn(`${LOG_PREFIX} media update listener failed:`, e);
    }
  }
}

function getBoolPrefSafe(pref: string, defVal = true): boolean {
  try {
    return Services.prefs.getBoolPref(pref, defVal);
  } catch {
    return defVal;
  }
}

export function formatBytes(bytes: number): string | undefined {
  if (!Number.isFinite(bytes) || bytes <= 0) return undefined;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1073741824) return `${(bytes / 1048576).toFixed(1)} MB`;
  return `${(bytes / 1073741824).toFixed(2)} GB`;
}

export function getMediaItemsForBrowser(browserId: number | null | undefined): MediaItem[] {
  if (!browserId) return [];
  return mediaByBrowser.get(browserId) ?? [];
}

export function getMediaItemsForActiveTab(gBrowser?: GBrowserLike | null): MediaItem[] {
  const gb =
    gBrowser ??
    (globalThis as unknown as { gBrowser?: GBrowserLike }).gBrowser ??
    null;
  const browserId = gb?.selectedBrowser?.browserId ?? null;
  return getMediaItemsForBrowser(browserId);
}

export function clearMediaForTab(browserId: number): void {
  lastPageUrlByBrowser.delete(browserId);
  if (mediaByBrowser.delete(browserId)) {
    notifyMediaUpdated(browserId);
  }
}

export function handleTabNavigation(
  browserId: number,
  newLocationSpec: string | undefined,
  isSameDocument: boolean,
): void {
  if (!browserId) return;
  const canonical = (newLocationSpec ?? "").split("#")[0];
  const prev = lastPageUrlByBrowser.get(browserId);
  if (!isSameDocument) {
    lastPageUrlByBrowser.set(browserId, canonical);
    clearMediaForTab(browserId);
    lastPageUrlByBrowser.set(browserId, canonical);
    return;
  }
  // SPA navigation (e.g. YouTube /watch?v=A -> /watch?v=B or X status changes):
  // clear stale media when the canonical URL (path + query) changed.
  if (canonical && prev && canonical !== prev) {
    clearMediaForTab(browserId);
  }
  if (canonical) {
    lastPageUrlByBrowser.set(browserId, canonical);
  }
}

function isBrowserPrivate(browser: TabBrowser): boolean {
  try {
    const pba = browser.contentPrincipal?.originAttributes?.privateBrowsingId ?? 0;
    if (pba > 0) return true;
    const { PrivateBrowsingUtils } = ChromeUtils.importESModule(
      "resource://gre/modules/PrivateBrowsingUtils.sys.mjs",
    );
    return Boolean(PrivateBrowsingUtils.isBrowserPrivate(browser));
  } catch {
    return false;
  }
}

function findOwnBrowser(
  channel: ChannelLike,
): { browser: TabBrowser; gBrowser: GBrowserLike } | null {
  let browserId = 0;
  try {
    browserId = Number(channel.browserId ?? 0);
  } catch {
    // Ignore
  }

  if (!browserId) {
    try {
      const bcid = channel.loadInfo?.browsingContextID;
      if (bcid) {
        browserId = BrowsingContext.get(bcid)?.top?.browserId ?? 0;
      }
    } catch {
      // Ignore
    }
  }

  if (!browserId) return null;

  const candidates =
    registeredGBrowsers.size > 0
      ? Array.from(registeredGBrowsers)
      : [
          (globalThis as unknown as { gBrowser?: GBrowserLike }).gBrowser,
        ].filter((gb): gb is GBrowserLike => Boolean(gb));

  for (const gb of candidates) {
    const found = gb.browsers?.find((b) => b.browserId === browserId);
    if (found) {
      return { browser: found, gBrowser: gb };
    }
  }
  return null;
}

export function cleanTabMediaTitle(rawTitle: string): string {
  const cleaned = rawTitle
    .replace(/^\(\d+\)\s*/, "")
    .replace(/\s*[-–|•]\s*(YouTube|Vimeo|Dailymotion|Twitch|SoundCloud|Kick)$/i, "")
    .replace(/\s*\/\s*X$/i, "")
    .trim();
  return cleaned || "G-Browser Medya";
}

function getCleanTabTitle(browser: TabBrowser, gBrowser: GBrowserLike): string {
  const tab = gBrowser.getTabForBrowser?.(browser);
  const raw = tab?.label || browser.contentTitle || "";
  return cleanTabMediaTitle(raw);
}

const SEGMENT_PATTERN =
  /\.(m4s|m4f|cmfv|cmfa)(\?|$)|\.ts(\?.*)?$|[/_-](seg|segment|frag|fragment|chunk)[-_]?\d+/i;
const STANDALONE_VIDEO_EXT = /\.(mp4|webm|mkv|m4v|ogv|flv|avi|mov)(\?|$)/i;
const AUDIO_EXT = /\.(mp3|wav|ogg|oga|m4a|aac|flac|opus)(\?|$)/i;
const STREAM_EXT = /\.(m3u8|mpd)(\?|$)/i;

const YT_MUXED_ITAGS = new Set(["18", "22"]);

export function normalizeMimeFormat(
  rawContentType: string,
  url: string,
  type: "video" | "audio",
): string {
  const extMatch = url.match(type === "audio" ? AUDIO_EXT : STANDALONE_VIDEO_EXT);
  if (extMatch?.[1]) {
    return extMatch[1].toUpperCase();
  }
  const cleanMime = rawContentType.split(";")[0].trim().toLowerCase();
  const subtype = cleanMime.split("/")[1]?.replace(/^x-/, "") ?? "";
  const fullSubtype = cleanMime.split("/")[1] ?? "";
  if (MIME_SUBTYPE_MAP[fullSubtype]) {
    return MIME_SUBTYPE_MAP[fullSubtype];
  }
  if (MIME_SUBTYPE_MAP[subtype]) {
    return MIME_SUBTYPE_MAP[subtype];
  }
  if (subtype && /^[a-z0-9]{2,6}$/i.test(subtype)) {
    return subtype.toUpperCase();
  }
  return type === "audio" ? "M4A" : "MP4";
}

export function buildMediaDedupeKey(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    const kept: string[] = [];
    for (const [k, v] of parsed.searchParams.entries()) {
      if (DISTINGUISHING_QUERY_PARAMS.has(k.toLowerCase())) {
        kept.push(`${k.toLowerCase()}=${v}`);
      }
    }
    kept.sort();
    const base = `${parsed.origin}${parsed.pathname}`;
    return kept.length > 0 ? `${base}?${kept.join("&")}` : base;
  } catch {
    return rawUrl.split("?")[0];
  }
}

interface YouTubeInfo {
  downloadUrl: string;
  dedupeKey: string;
  format: string;
  type: "video" | "audio";
  totalBytes: number;
}

function parseYouTube(url: string): YouTubeInfo | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const itag = u.searchParams.get("itag") ?? "";
  const mime = (u.searchParams.get("mime") ?? "").split(";")[0].trim();
  const id = u.searchParams.get("id") ?? u.searchParams.get("docid") ?? "";
  const clen = Number(u.searchParams.get("clen") ?? "0");

  for (const p of ["range", "rn", "rbuf", "ump", "srfvp"]) {
    u.searchParams.delete(p);
  }

  const isAudio = mime.startsWith("audio");
  let format: string;
  if (isAudio) {
    format = itag === "140" ? "M4A" : itag === "251" ? "OPUS" : "AUDIO";
  } else if (YT_MUXED_ITAGS.has(itag)) {
    format = itag === "22" ? "MP4 720p" : "MP4 360p";
  } else {
    format = `MP4 (${itag || "Video"})`;
  }

  return {
    downloadUrl: u.toString(),
    dedupeKey: `yt:${id}:${itag}`,
    format,
    type: isAudio ? "audio" : "video",
    totalBytes: clen,
  };
}

function upsertMediaItem(
  browserId: number,
  entry: Omit<MediaItem, "id" | "timestamp">,
): void {
  const list = mediaByBrowser.get(browserId) ?? [];
  const existing = list.find((item) => item.dedupeKey === entry.dedupeKey);

  if (existing) {
    existing.url = entry.url;
    if (entry.size) existing.size = entry.size;
    if (entry.pageUrl) existing.pageUrl = entry.pageUrl;
  } else {
    itemCounter += 1;
    list.unshift({
      ...entry,
      id: `media-${itemCounter}`,
      timestamp: Date.now(),
    });
    if (list.length > MAX_ITEMS_PER_TAB) {
      list.pop();
    }
  }
  mediaByBrowser.set(browserId, list);
  notifyMediaUpdated(browserId);
}

function processChannel(channel: ChannelLike): void {
  const url = channel.URI?.spec ?? "";
  if (!/^https?:/i.test(url)) return;

  try {
    const status = Number(channel.responseStatus ?? 200);
    if (status >= 400) return;
  } catch {
    // Ignore status lookup failure on synthetic channels
  }

  let rawContentType = "";
  try {
    rawContentType = (channel.contentType ?? "").toLowerCase();
  } catch {
    // Ignore
  }
  const cleanMime = rawContentType.split(";")[0].trim();

  const isYouTube = url.includes("googlevideo.com/videoplayback");
  const isStream =
    cleanMime.includes("mpegurl") ||
    cleanMime.includes("dash+xml") ||
    STREAM_EXT.test(url);
  const isAudio = cleanMime.startsWith("audio/") || AUDIO_EXT.test(url);
  const isVideo =
    (cleanMime.startsWith("video/") && cleanMime !== "video/mp2t") ||
    STANDALONE_VIDEO_EXT.test(url);

  if (!isYouTube && !isStream && !isAudio && !isVideo) return;
  if (!isYouTube && !isStream && SEGMENT_PATTERN.test(url)) return;

  const owner = findOwnBrowser(channel);
  if (!owner?.browser.browserId) return;
  const { browser, gBrowser } = owner;

  let contentLength = -1;
  try {
    contentLength = Number(channel.contentLength ?? -1);
  } catch {
    // Ignore
  }

  let type: MediaItem["type"];
  let format: string;
  let downloadUrl = url;
  let dedupeKey = buildMediaDedupeKey(url);
  let totalBytes = contentLength;

  if (isYouTube) {
    const yt = parseYouTube(url);
    if (!yt) return;
    type = yt.type;
    format = yt.format;
    downloadUrl = yt.downloadUrl;
    dedupeKey = yt.dedupeKey;
    totalBytes = yt.totalBytes;
  } else if (isStream) {
    type = "stream";
    format =
      /\.mpd(\?|$)/i.test(url) || cleanMime.includes("dash")
        ? "DASH (MPD)"
        : "HLS (M3U8)";
  } else {
    if (contentLength > 0 && contentLength < MIN_MEDIA_BYTES) return;
    type = isAudio && !STANDALONE_VIDEO_EXT.test(url) ? "audio" : "video";
    format = normalizeMimeFormat(rawContentType, url, type);
  }

  if (type === "video" && !getBoolPrefSafe("floorp.mediadownloader.detect.video")) return;
  if (type === "audio" && !getBoolPrefSafe("floorp.mediadownloader.detect.audio")) return;
  if (type === "stream" && !getBoolPrefSafe("floorp.mediadownloader.detect.stream")) return;

  const browserId = browser.browserId!;
  const size = formatBytes(totalBytes) ?? (type === "stream" ? "Canlı / Akış" : undefined);
  const pageUrl = browser.currentURI?.spec;
  const isPrivate = isBrowserPrivate(browser);

  if (pageUrl) {
    lastPageUrlByBrowser.set(browserId, pageUrl.split("#")[0]);
  }

  upsertMediaItem(browserId, {
    dedupeKey,
    url: downloadUrl,
    pageUrl,
    isPrivate,
    title: `${getCleanTabTitle(browser, gBrowser)} (${format})`,
    type,
    format,
    size,
    browserId,
  });
}

export function ingestDomMediaUrls(
  browser: TabBrowser,
  gBrowser: GBrowserLike,
  urls: string[],
): void {
  const browserId = browser.browserId;
  if (!browserId || !Array.isArray(urls)) return;
  const pageUrl = browser.currentURI?.spec;
  const isPrivate = isBrowserPrivate(browser);
  const baseTitle = getCleanTabTitle(browser, gBrowser);

  for (const raw of urls) {
    if (!raw || !/^https?:/i.test(raw)) continue;
    if (SEGMENT_PATTERN.test(raw) && !STREAM_EXT.test(raw)) continue;
    const isStream = STREAM_EXT.test(raw);
    const isAudio = AUDIO_EXT.test(raw);
    const type: MediaItem["type"] = isStream
      ? "stream"
      : isAudio
      ? "audio"
      : "video";
    const format = isStream
      ? /\.mpd(\?|$)/i.test(raw)
        ? "DASH (MPD)"
        : "HLS (M3U8)"
      : normalizeMimeFormat("", raw, type === "audio" ? "audio" : "video");

    upsertMediaItem(browserId, {
      dedupeKey: buildMediaDedupeKey(raw),
      url: raw,
      pageUrl,
      isPrivate,
      title: `${baseTitle} (${format})`,
      type,
      format,
      browserId,
    });
  }
}

const mediaHttpObserver = {
  QueryInterface: ChromeUtils.generateQI(["nsIObserver"]),

  observe(subject: nsISupports, topic: string) {
    if (
      topic !== "http-on-examine-response" &&
      topic !== "http-on-examine-cached-response" &&
      topic !== "http-on-examine-merged-response"
    ) {
      return;
    }
    if (!(subject instanceof Ci.nsIHttpChannel)) return;
    const spec = (subject as unknown as ChannelLike).URI?.spec ?? "";
    if (
      !spec ||
      spec.startsWith("http://localhost:") ||
      spec.startsWith("http://127.0.0.1:")
    ) {
      return;
    }
    if (!getBoolPrefSafe("floorp.mediadownloader.enabled")) return;
    try {
      processChannel(subject as unknown as ChannelLike);
    } catch (e) {
      console.warn(`${LOG_PREFIX} failed to process response:`, e);
    }
  },
};

export function registerMediaWindow(gBrowser?: GBrowserLike | null): void {
  if (gBrowser) {
    registeredGBrowsers.add(gBrowser);
  }
  startMediaObserver();
}

export function unregisterMediaWindow(gBrowser?: GBrowserLike | null): void {
  if (gBrowser) {
    for (const b of gBrowser.browsers ?? []) {
      if (b.browserId) {
        mediaByBrowser.delete(b.browserId);
        lastPageUrlByBrowser.delete(b.browserId);
      }
    }
    registeredGBrowsers.delete(gBrowser);
  }
  if (registeredGBrowsers.size === 0) {
    stopMediaObserver();
  }
}

export function startMediaObserver(): void {
  if (observerRegistered) return;
  try {
    Services.obs.addObserver(mediaHttpObserver, "http-on-examine-response");
    Services.obs.addObserver(
      mediaHttpObserver,
      "http-on-examine-cached-response",
    );
    Services.obs.addObserver(
      mediaHttpObserver,
      "http-on-examine-merged-response",
    );
    observerRegistered = true;
  } catch (e) {
    console.error(`${LOG_PREFIX} failed to register HTTP observer:`, e);
  }
}

export function stopMediaObserver(): void {
  if (!observerRegistered) return;
  try {
    Services.obs.removeObserver(mediaHttpObserver, "http-on-examine-response");
    Services.obs.removeObserver(
      mediaHttpObserver,
      "http-on-examine-cached-response",
    );
    Services.obs.removeObserver(
      mediaHttpObserver,
      "http-on-examine-merged-response",
    );
  } catch (e) {
    console.warn(`${LOG_PREFIX} failed to remove HTTP observer:`, e);
  }
  observerRegistered = false;
  if (registeredGBrowsers.size === 0) {
    mediaByBrowser.clear();
    lastPageUrlByBrowser.clear();
  }
}

export function fileExtensionFor(item: MediaItem): string {
  const f = item.format.toUpperCase();
  if (item.type === "stream") return f.includes("DASH") ? "mpd" : "ts";
  if (f.includes("OPUS")) return "opus";
  if (f.includes("WEBM")) return "webm";
  if (f.includes("MP3")) return "mp3";
  if (f.includes("M4A")) return "m4a";
  if (f.startsWith("MP4")) return "mp4";
  const known = f.match(
    /^(MP4|MKV|M4V|OGV|FLV|AVI|MOV|WAV|OGG|OGA|AAC|FLAC|TS)$/,
  );
  if (known) return known[1].toLowerCase();
  return item.type === "audio" ? "m4a" : "mp4";
}

function buildReferrerInfo(pageUrl?: string): unknown {
  if (!pageUrl || !/^https?:/i.test(pageUrl)) return null;
  try {
    const uri = Services.io.newURI(pageUrl);
    // deno-lint-ignore no-explicit-any
    const ReferrerInfo = (Components as any).Constructor(
      "@mozilla.org/referrer-info;1",
      "nsIReferrerInfo",
      "init",
    );
    return new ReferrerInfo(Ci.nsIReferrerInfo.EMPTY, true, uri);
  } catch {
    return null;
  }
}

export interface DownloadResult {
  ok: boolean;
  targetPath?: string;
  error?: string;
}

export async function downloadMediaItem(
  item: MediaItem,
  onHlsProgress?: (p: HlsDownloadProgress) => void,
): Promise<DownloadResult> {
  const safeBase =
    item.title.replace(/[\\/:*?"<>|]/g, "_").trim().slice(0, 110) || "g-browser-medya";

  try {
    const { Downloads } = ChromeUtils.importESModule(
      "resource://gre/modules/Downloads.sys.mjs",
    );
    const downloadsDir = await Downloads.getPreferredDownloadsDirectory();

    // HLS (.m3u8) streams: assemble real playable video segments instead of
    // saving a tiny unplayable text playlist file!
    if (item.type === "stream" && item.format.toUpperCase().includes("HLS")) {
      const assembled = await downloadHlsStreamToBytes(item.url, {
        referrer: item.pageUrl,
        onProgress: onHlsProgress,
      });
      const ext = assembled.isFmp4 ? "mp4" : "ts";
      const targetPath = await deduplicateTargetFilePath(
        downloadsDir,
        safeBase,
        ext,
      );
      await IOUtils.write(targetPath, assembled.data, {
        tmpPath: `${targetPath}.tmp`,
      });
      return { ok: true, targetPath };
    }

    const ext = fileExtensionFor(item);
    const targetPath = await deduplicateTargetFilePath(
      downloadsDir,
      safeBase,
      ext,
    );
    const referrerInfo = buildReferrerInfo(item.pageUrl);
    // deno-lint-ignore no-explicit-any
    const sourceSpec: Record<string, any> = {
      url: item.url,
      isPrivate: Boolean(item.isPrivate),
    };
    if (referrerInfo) {
      sourceSpec.referrerInfo = referrerInfo;
    }

    const download = await Downloads.createDownload({
      source: sourceSpec,
      target: { path: targetPath },
    });
    const list = await Downloads.getList(Downloads.ALL);
    await list.add(download);

    // Race initial connection against 1.5s so immediate HTTP 403/404 errors are
    // caught and surfaced honestly while large multi-minute downloads continue in background.
    let immediateError: string | null = null;
    const startPromise = download.start().catch((e: unknown) => {
      immediateError = e instanceof Error ? e.message : String(e);
      console.error(`${LOG_PREFIX} download failed:`, e);
    });
    await Promise.race([
      startPromise,
      new Promise((resolve) => setTimeout(resolve, 650)),
    ]);
    if (immediateError) {
      return { ok: false, error: immediateError };
    }
    return { ok: true, targetPath };
  } catch (error) {
    console.error(`${LOG_PREFIX} could not start download:`, error);
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

export function openDownloadManager(): void {
  const win = globalThis as unknown as {
    BrowserCommands?: { downloadsUI?: () => void };
    switchToTabHavingURI?: (uri: string, openNew: boolean) => void;
  };
  if (typeof win.BrowserCommands?.downloadsUI === "function") {
    win.BrowserCommands.downloadsUI();
    return;
  }
  if (typeof win.switchToTabHavingURI === "function") {
    win.switchToTabHavingURI("about:downloads", true);
    return;
  }
  console.error(`${LOG_PREFIX} no download manager entry point available`);
}

export function copyMediaUrlToClipboard(url: string): boolean {
  try {
    const helper = Cc["@mozilla.org/widget/clipboardhelper;1"].getService(
      Ci.nsIClipboardHelper,
    );
    helper.copyString(url);
    return true;
  } catch (e) {
    console.error(`${LOG_PREFIX} could not copy URL to clipboard:`, e);
    return false;
  }
}
