/* -*- indent-tabs-mode: nil; js-indent-level: 2 -*-
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

import {
  createFFmpegWorkerBlobUrl,
  FFMPEG_CORE_JS_SHA256,
  FFMPEG_CORE_MIRRORS,
  FFMPEG_CORE_VERSION,
  FFMPEG_CORE_WASM_SHA256,
  FFmpeg,
} from "#libs/vendor/ffmpeg/mod.ts";

export type StudioOperation =
  | { kind: "mp3"; bitrateKbps?: 128 | 192 | 256 | 320 }
  | { kind: "trim"; startTime: string; duration: string; reencode?: boolean }
  | {
      kind: "gif";
      startTime: string;
      duration: string;
      width: number;
      fps: number;
    };

export interface StudioProgress {
  stage: "caching-core" | "loading-engine" | "fetching-input" | "converting" | "saving";
  percent: number;
  detail?: string;
}

export interface StudioResult {
  ok: boolean;
  outputPath?: string;
  error?: string;
}

const CORE_DIR_NAME = "gbrowser-ffmpeg-core";
const CORE_JS_FILENAME = `ffmpeg-core-${FFMPEG_CORE_VERSION}.js`;
const CORE_WASM_FILENAME = `ffmpeg-core-${FFMPEG_CORE_VERSION}.wasm`;

let sharedFFmpeg: FFmpeg | null = null;
let activeBlobUrls: string[] = [];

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

async function computeSha256Hex(bytes: Uint8Array): Promise<string> {
  try {
    const hasher = Cc["@mozilla.org/security/hash;1"].createInstance(
      Ci.nsICryptoHash,
    );
    hasher.init(Ci.nsICryptoHash.SHA256 ?? 5);
    hasher.update(bytes, bytes.byteLength);
    const binary = hasher.finish(false);
    let hex = "";
    for (let i = 0; i < binary.length; i++) {
      hex += binary.charCodeAt(i).toString(16).padStart(2, "0");
    }
    return hex;
  } catch {
    const digest = await crypto.subtle.digest(
      "SHA-256",
      bytes as unknown as BufferSource,
    );
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
}

function getCoreCachePaths(): { dir: string; jsPath: string; wasmPath: string } {
  const dir = PathUtils.join(PathUtils.profileDir, CORE_DIR_NAME);
  return {
    dir,
    jsPath: PathUtils.join(dir, CORE_JS_FILENAME),
    wasmPath: PathUtils.join(dir, CORE_WASM_FILENAME),
  };
}

export async function isFFmpegCoreCached(): Promise<boolean> {
  try {
    const { jsPath, wasmPath } = getCoreCachePaths();
    const [hasJs, hasWasm] = await Promise.all([
      IOUtils.exists(jsPath),
      IOUtils.exists(wasmPath),
    ]);
    return Boolean(hasJs && hasWasm);
  } catch {
    return false;
  }
}

async function fetchWithProgressAndVerify(
  urls: string[],
  expectedSha256: string,
  onProgress?: (percent: number) => void,
): Promise<Uint8Array> {
  let lastError: unknown;
  for (const url of urls) {
    try {
      const res = await fetch(url, { credentials: "omit" });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} from ${url}`);
      }
      const total = Number(res.headers.get("content-length") ?? "0");
      const reader = res.body?.getReader();
      let bytes: Uint8Array;
      if (reader) {
        const chunks: Uint8Array[] = [];
        let received = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            received += value.byteLength;
            if (total > 0) {
              onProgress?.(Math.min(99, Math.round((received / total) * 100)));
            }
          }
        }
        bytes = new Uint8Array(received);
        let pos = 0;
        for (const chunk of chunks) {
          bytes.set(chunk, pos);
          pos += chunk.byteLength;
        }
      } else {
        bytes = new Uint8Array(await res.arrayBuffer());
      }

      const actualSha = await computeSha256Hex(bytes);
      if (actualSha !== expectedSha256) {
        throw new Error(
          `SHA-256 mismatch for ${url}: expected ${expectedSha256}, got ${actualSha}`,
        );
      }
      onProgress?.(100);
      return bytes;
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error(String(lastError ?? "Failed to fetch FFmpeg core"));
}

async function ensureCoreBytes(
  onProgress?: (p: StudioProgress) => void,
): Promise<{ jsBytes: Uint8Array; wasmBytes: Uint8Array }> {
  const { dir, jsPath, wasmPath } = getCoreCachePaths();
  await IOUtils.makeDirectory(dir, { ignoreExisting: true });

  let jsBytes: Uint8Array | null = null;
  let wasmBytes: Uint8Array | null = null;

  if (await IOUtils.exists(jsPath)) {
    const candidate = await IOUtils.read(jsPath);
    if ((await computeSha256Hex(candidate)) === FFMPEG_CORE_JS_SHA256) {
      jsBytes = candidate;
    }
  }

  if (await IOUtils.exists(wasmPath)) {
    const candidate = await IOUtils.read(wasmPath);
    if ((await computeSha256Hex(candidate)) === FFMPEG_CORE_WASM_SHA256) {
      wasmBytes = candidate;
    }
  }

  if (!jsBytes) {
    onProgress?.({ stage: "caching-core", percent: 2 });
    jsBytes = await fetchWithProgressAndVerify(
      FFMPEG_CORE_MIRRORS.map((m) => `${m}/ffmpeg-core.js`),
      FFMPEG_CORE_JS_SHA256,
    );
    await IOUtils.write(jsPath, jsBytes, { tmpPath: `${jsPath}.tmp` });
  }

  if (!wasmBytes) {
    onProgress?.({ stage: "caching-core", percent: 5 });
    wasmBytes = await fetchWithProgressAndVerify(
      FFMPEG_CORE_MIRRORS.map((m) => `${m}/ffmpeg-core.wasm`),
      FFMPEG_CORE_WASM_SHA256,
      (pct) =>
        onProgress?.({
          stage: "caching-core",
          percent: Math.max(5, Math.round(5 + pct * 0.9)),
        }),
    );
    await IOUtils.write(wasmPath, wasmBytes, { tmpPath: `${wasmPath}.tmp` });
  }

  return { jsBytes, wasmBytes };
}

async function getLoadedFFmpeg(
  onProgress?: (p: StudioProgress) => void,
): Promise<FFmpeg> {
  if (sharedFFmpeg?.loaded) {
    return sharedFFmpeg;
  }
  const { jsBytes, wasmBytes } = await ensureCoreBytes(onProgress);
  onProgress?.({ stage: "loading-engine", percent: 96 });

  const classWorkerURL = createFFmpegWorkerBlobUrl();
  const coreURL = URL.createObjectURL(
    new Blob([jsBytes as unknown as BlobPart], { type: "text/javascript" }),
  );
  const wasmURL = URL.createObjectURL(
    new Blob([wasmBytes as unknown as BlobPart], { type: "application/wasm" }),
  );
  activeBlobUrls.push(classWorkerURL, coreURL, wasmURL);

  const ffmpeg = new FFmpeg();
  await ffmpeg.load({ classWorkerURL, coreURL, wasmURL });
  sharedFFmpeg = ffmpeg;
  return ffmpeg;
}

export function destroyFFmpegStudio(): void {
  try {
    sharedFFmpeg?.terminate();
  } catch {
    // Ignore worker termination errors on window shutdown
  }
  sharedFFmpeg = null;
  for (const blobUrl of activeBlobUrls) {
    try {
      URL.revokeObjectURL(blobUrl);
    } catch {
      // Ignore already-revoked URLs
    }
  }
  activeBlobUrls = [];
}

export async function deduplicateTargetFilePath(
  directory: string,
  baseName: string,
  extension: string,
): Promise<string> {
  const cleanBase =
    baseName.replace(/[\\/:*?"<>|]/g, "_").trim().slice(0, 110) || "g-browser-media";
  const cleanExt = extension.replace(/^\.+/, "").toLowerCase() || "mp4";
  let candidate = PathUtils.join(directory, `${cleanBase}.${cleanExt}`);
  let suffix = 1;
  while (await IOUtils.exists(candidate)) {
    candidate = PathUtils.join(
      directory,
      `${cleanBase} (${suffix}).${cleanExt}`,
    );
    suffix += 1;
  }
  return candidate;
}

async function registerSavedFileInDownloadsList(
  targetPath: string,
  sourceUrl: string,
  isPrivate: boolean,
): Promise<void> {
  try {
    const { Downloads } = ChromeUtils.importESModule(
      "resource://gre/modules/Downloads.sys.mjs",
    );
    const fileUrl = Services.io.newFileURI(new FileUtils.File(targetPath)).spec;
    const dl = await Downloads.createDownload({
      source: { url: sourceUrl.startsWith("http") ? fileUrl : fileUrl, isPrivate },
      target: { path: targetPath },
    });
    const list = await Downloads.getList(Downloads.ALL);
    await list.add(dl);
    dl.refresh?.();
  } catch {
    // File is already safely written to disk via IOUtils.write; download list
    // registration is purely a convenience entry for Ctrl+J.
  }
}

declare const FileUtils: {
  File: new (path: string) => nsIFile;
};

export async function runMediaStudioJob(
  input:
    | { kind: "bytes"; data: Uint8Array; title: string; inputExt: string; isPrivate?: boolean }
    | { kind: "url"; url: string; title: string; inputExt: string; referrer?: string; isPrivate?: boolean },
  operation: StudioOperation,
  onProgress?: (p: StudioProgress) => void,
): Promise<StudioResult> {
  let ffmpeg: FFmpeg | null = null;
  const jobId = Date.now().toString(36);
  const inExt = input.inputExt.replace(/^\.+/, "").toLowerCase() || "mp4";
  const outExt =
    operation.kind === "mp3"
      ? "mp3"
      : operation.kind === "gif"
      ? "gif"
      : inExt === "webm" && !operation.reencode
      ? "webm"
      : "mp4";
  const inName = `in_${jobId}.${inExt}`;
  const outName = `out_${jobId}.${outExt}`;

  let progressHandler: ((e: { progress: number }) => void) | null = null;

  try {
    ffmpeg = await getLoadedFFmpeg(onProgress);

    let inputBytes: Uint8Array;
    if (input.kind === "bytes") {
      inputBytes = input.data;
    } else {
      onProgress?.({ stage: "fetching-input", percent: 5 });
      const res = await fetch(input.url, {
        credentials: "include",
        referrer: input.referrer || undefined,
      });
      if (!res.ok) {
        throw new Error(`Medya indirilemedi (HTTP ${res.status})`);
      }
      inputBytes = new Uint8Array(await res.arrayBuffer());
    }

    await ffmpeg.writeFile(inName, inputBytes);

    progressHandler = ({ progress }: { progress: number }) => {
      const pct = Number.isFinite(progress)
        ? Math.max(0, Math.min(99, Math.round(progress * 100)))
        : 50;
      onProgress?.({ stage: "converting", percent: pct });
    };
    ffmpeg.on("progress", progressHandler);
    onProgress?.({ stage: "converting", percent: 1 });

    let args: string[];
    if (operation.kind === "mp3") {
      args = buildMp3Args(inName, outName, operation.bitrateKbps ?? 192);
    } else if (operation.kind === "trim") {
      args = buildTrimArgs(
        inName,
        outName,
        operation.startTime,
        operation.duration,
        operation.reencode ?? false,
      );
    } else {
      args = buildGifArgs(
        inName,
        outName,
        operation.startTime,
        operation.duration,
        operation.width,
        operation.fps,
      );
    }

    let exitCode = await ffmpeg.exec(args);
    // If lossless stream copy failed on trim (e.g. codec/container mismatch),
    // automatically retry with clean H.264/AAC re-encoding.
    if (exitCode !== 0 && operation.kind === "trim" && !operation.reencode) {
      const retryOut = `out_retry_${jobId}.mp4`;
      const retryArgs = buildTrimArgs(
        inName,
        retryArgsOutName(retryOut),
        operation.startTime,
        operation.duration,
        true,
      );
      exitCode = await ffmpeg.exec(retryArgs);
      if (exitCode === 0) {
        const retryBytes = (await ffmpeg.readFile(retryOut)) as Uint8Array;
        await safeDeleteFFmpegFile(ffmpeg, retryOut);
        return await saveOutputBytes(
          retryBytes,
          input.title,
          operation.kind,
          "mp4",
          input.isPrivate ?? false,
          onProgress,
        );
      }
    }

    if (exitCode !== 0) {
      throw new Error(`FFmpeg işlemi hata kodu ile sonlandı (${exitCode})`);
    }

    const outData = (await ffmpeg.readFile(outName)) as Uint8Array;
    if (!outData || outData.byteLength === 0) {
      throw new Error("Dönüştürülen dosya boş üretildi");
    }

    return await saveOutputBytes(
      outData,
      input.title,
      operation.kind,
      outExt,
      input.isPrivate ?? false,
      onProgress,
    );
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  } finally {
    if (ffmpeg && progressHandler) {
      ffmpeg.off("progress", progressHandler);
    }
    if (ffmpeg) {
      await safeDeleteFFmpegFile(ffmpeg, inName);
      await safeDeleteFFmpegFile(ffmpeg, outName);
    }
  }
}

function retryArgsOutName(name: string): string {
  return name;
}

async function safeDeleteFFmpegFile(ffmpeg: FFmpeg, name: string): Promise<void> {
  try {
    await ffmpeg.deleteFile(name);
  } catch {
    // Ignore missing virtual FS files
  }
}

async function saveOutputBytes(
  outData: Uint8Array,
  baseTitle: string,
  opKind: StudioOperation["kind"],
  outExt: string,
  isPrivate: boolean,
  onProgress?: (p: StudioProgress) => void,
): Promise<StudioResult> {
  onProgress?.({ stage: "saving", percent: 99 });
  const { Downloads } = ChromeUtils.importESModule(
    "resource://gre/modules/Downloads.sys.mjs",
  );
  const downloadsDir = await Downloads.getPreferredDownloadsDirectory();
  const suffix =
    opKind === "mp3" ? " - Ses" : opKind === "trim" ? " - Kırpılmış" : " - GIF";
  const targetPath = await deduplicateTargetFilePath(
    downloadsDir,
    `${baseTitle}${suffix}`,
    outExt,
  );
  await IOUtils.write(targetPath, outData, { tmpPath: `${targetPath}.tmp` });
  await registerSavedFileInDownloadsList(targetPath, targetPath, isPrivate);
  onProgress?.({ stage: "saving", percent: 100 });
  return { ok: true, outputPath: targetPath };
}
