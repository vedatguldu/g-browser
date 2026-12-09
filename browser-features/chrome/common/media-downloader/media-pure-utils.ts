/* -*- indent-tabs-mode: nil; js-indent-level: 2 -*-
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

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

const STANDALONE_VIDEO_EXT = /\.(mp4|webm|mkv|m4v|ogv|flv|avi|mov)(\?|$)/i;
const AUDIO_EXT = /\.(mp3|wav|ogg|oga|m4a|aac|flac|opus)(\?|$)/i;

export function formatBytes(bytes: number): string | undefined {
  if (!Number.isFinite(bytes) || bytes <= 0) return undefined;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1073741824) return `${(bytes / 1048576).toFixed(1)} MB`;
  return `${(bytes / 1073741824).toFixed(2)} GB`;
}

export function cleanTabMediaTitle(rawTitle: string): string {
  const cleaned = rawTitle
    .replace(/^\(\d+\)\s*/, "")
    .replace(/\s*[-–|•]\s*(YouTube|Vimeo|Dailymotion|Twitch|SoundCloud|Kick)$/i, "")
    .replace(/\s*\/\s*X$/i, "")
    .trim();
  return cleaned || "G-Browser Medya";
}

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

export function parseTimestampSeconds(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return 0;
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const val = Number(trimmed);
    if (!Number.isFinite(val) || val < 0) {
      throw new Error(`Invalid timestamp: ${raw}`);
    }
    return val;
  }
  const parts = trimmed.split(":");
  if (parts.length < 2 || parts.length > 3) {
    throw new Error(`Invalid timestamp format: ${raw}`);
  }
  let seconds = 0;
  for (const part of parts) {
    if (!/^\d+(\.\d+)?$/.test(part.trim())) {
      throw new Error(`Invalid timestamp segment in: ${raw}`);
    }
    seconds = seconds * 60 + Number(part.trim());
  }
  if (!Number.isFinite(seconds) || seconds < 0) {
    throw new Error(`Invalid timestamp: ${raw}`);
  }
  return seconds;
}

export function buildMp3Args(
  inputName: string,
  outputName: string,
  bitrateKbps: 128 | 192 | 256 | 320 = 192,
): string[] {
  return [
    "-i",
    inputName,
    "-vn",
    "-acodec",
    "libmp3lame",
    "-b:a",
    `${bitrateKbps}k`,
    outputName,
  ];
}

export function buildTrimArgs(
  inputName: string,
  outputName: string,
  startTime: string,
  duration: string,
  reencode = false,
): string[] {
  const startSec = parseTimestampSeconds(startTime);
  const durSec = parseTimestampSeconds(duration);
  if (durSec <= 0) {
    throw new Error("Trim duration must be greater than 0 seconds");
  }
  if (!reencode) {
    return [
      "-ss",
      String(startSec),
      "-i",
      inputName,
      "-t",
      String(durSec),
      "-c",
      "copy",
      outputName,
    ];
  }
  return [
    "-ss",
    String(startSec),
    "-i",
    inputName,
    "-t",
    String(durSec),
    "-c:v",
    "libx264",
    "-preset",
    "ultrafast",
    "-crf",
    "23",
    "-c:a",
    "aac",
    "-b:a",
    "160k",
    outputName,
  ];
}

export function buildGifArgs(
  inputName: string,
  outputName: string,
  startTime: string,
  duration: string,
  width = 480,
  fps = 12,
): string[] {
  const startSec = parseTimestampSeconds(startTime);
  const durSec = parseTimestampSeconds(duration);
  if (durSec <= 0 || durSec > 60) {
    throw new Error("GIF duration must be between 0.5 and 60 seconds");
  }
  const clampedWidth = Math.max(120, Math.min(1280, Math.round(width)));
  const clampedFps = Math.max(4, Math.min(30, Math.round(fps)));
  return [
    "-ss",
    String(startSec),
    "-t",
    String(durSec),
    "-i",
    inputName,
    "-vf",
    `fps=${clampedFps},scale=${clampedWidth}:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse`,
    "-loop",
    "0",
    outputName,
  ];
}
