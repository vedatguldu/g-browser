/* -*- indent-tabs-mode: nil; js-indent-level: 2 -*-
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

export interface HlsVariant {
  bandwidth: number;
  resolution?: string;
  url: string;
}

export interface HlsEncryptionKey {
  method: "NONE" | "AES-128" | string;
  uri?: string;
  iv?: Uint8Array;
}

export interface HlsSegment {
  url: string;
  duration: number;
  sequence: number;
  key?: HlsEncryptionKey;
}

export interface HlsMediaPlaylist {
  initSegmentUrl?: string;
  segments: HlsSegment[];
  isEndList: boolean;
}

export interface HlsDownloadProgress {
  downloadedSegments: number;
  totalSegments: number;
  percent: number;
  bytesDownloaded: number;
}

export function resolveHlsUrl(ref: string, baseUrl: string): string {
  return new URL(ref.trim(), baseUrl).toString();
}

function parseAttributeList(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const regex = /([A-Z0-9-]+)=("([^"]*)"|([^,]*))/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(raw)) !== null) {
    const key = match[1].toUpperCase();
    const val = match[3] !== undefined ? match[3] : match[4];
    attrs[key] = val.trim();
  }
  return attrs;
}

function parseHexIv(hex: string): Uint8Array | undefined {
  const cleaned = hex.replace(/^0x/i, "").trim();
  if (cleaned.length !== 32 || !/^[0-9a-fA-F]+$/.test(cleaned)) {
    return undefined;
  }
  const out = new Uint8Array(16);
  for (let i = 0; i < 16; i++) {
    out[i] = parseInt(cleaned.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function isHlsMasterPlaylist(playlistText: string): boolean {
  return /#EXT-X-STREAM-INF:/i.test(playlistText);
}

export function parseHlsMasterPlaylist(
  playlistText: string,
  baseUrl: string,
): HlsVariant[] {
  const lines = playlistText.split(/\r?\n/).map((l) => l.trim());
  const variants: HlsVariant[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.toUpperCase().startsWith("#EXT-X-STREAM-INF:")) continue;
    const attrs = parseAttributeList(line.slice("#EXT-X-STREAM-INF:".length));
    const bandwidth = Number(attrs["AVERAGE-BANDWIDTH"] || attrs["BANDWIDTH"] || "0");
    const resolution = attrs["RESOLUTION"];

    for (let j = i + 1; j < lines.length; j++) {
      const next = lines[j];
      if (!next) continue;
      if (next.startsWith("#")) continue;
      variants.push({
        bandwidth: Number.isFinite(bandwidth) ? bandwidth : 0,
        resolution,
        url: resolveHlsUrl(next, baseUrl),
      });
      i = j;
      break;
    }
  }

  return variants.sort((a, b) => b.bandwidth - a.bandwidth);
}

export function parseHlsMediaPlaylist(
  playlistText: string,
  baseUrl: string,
): HlsMediaPlaylist {
  const lines = playlistText.split(/\r?\n/).map((l) => l.trim());
  const segments: HlsSegment[] = [];
  let initSegmentUrl: string | undefined;
  let mediaSequence = 0;
  let currentKey: HlsEncryptionKey | undefined;
  let pendingDuration = 0;
  let isEndList = false;

  for (const line of lines) {
    if (!line) continue;
    const upper = line.toUpperCase();

    if (upper.startsWith("#EXT-X-MEDIA-SEQUENCE:")) {
      const seq = Number(line.split(":")[1]?.trim() ?? "0");
      if (Number.isFinite(seq) && seq >= 0) {
        mediaSequence = seq;
      }
      continue;
    }

    if (upper.startsWith("#EXT-X-MAP:")) {
      const attrs = parseAttributeList(line.slice("#EXT-X-MAP:".length));
      if (attrs["URI"]) {
        initSegmentUrl = resolveHlsUrl(attrs["URI"], baseUrl);
      }
      continue;
    }

    if (upper.startsWith("#EXT-X-KEY:")) {
      const attrs = parseAttributeList(line.slice("#EXT-X-KEY:".length));
      const method = (attrs["METHOD"] || "NONE").toUpperCase();
      if (method === "NONE") {
        currentKey = undefined;
      } else {
        currentKey = {
          method,
          uri: attrs["URI"] ? resolveHlsUrl(attrs["URI"], baseUrl) : undefined,
          iv: attrs["IV"] ? parseHexIv(attrs["IV"]) : undefined,
        };
      }
      continue;
    }

    if (upper.startsWith("#EXTINF:")) {
      const durStr = line.slice("#EXTINF:".length).split(",")[0].trim();
      const dur = Number(durStr);
      pendingDuration = Number.isFinite(dur) ? dur : 0;
      continue;
    }

    if (upper === "#EXT-X-ENDLIST") {
      isEndList = true;
      continue;
    }

    if (line.startsWith("#")) {
      continue;
    }

    segments.push({
      url: resolveHlsUrl(line, baseUrl),
      duration: pendingDuration,
      sequence: mediaSequence + segments.length,
      key: currentKey ? { ...currentKey } : undefined,
    });
    pendingDuration = 0;
  }

  return {
    initSegmentUrl,
    segments,
    isEndList,
  };
}

function buildSequenceIv(sequence: number): Uint8Array {
  const iv = new Uint8Array(16);
  const view = new DataView(iv.buffer);
  view.setUint32(12, sequence >>> 0, false);
  return iv;
}

async function decryptAes128Segment(
  encrypted: Uint8Array,
  rawKey: Uint8Array,
  iv: Uint8Array,
): Promise<Uint8Array> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    rawKey as unknown as BufferSource,
    { name: "AES-CBC" },
    false,
    ["decrypt"],
  );
  const plain = await crypto.subtle.decrypt(
    { name: "AES-CBC", iv: iv as unknown as BufferSource },
    cryptoKey,
    encrypted as unknown as BufferSource,
  );
  return new Uint8Array(plain);
}

export async function downloadHlsStreamToBytes(
  playlistUrl: string,
  options?: {
    referrer?: string;
    onProgress?: (progress: HlsDownloadProgress) => void;
    signal?: AbortSignal;
    fetchImpl?: typeof fetch;
  },
): Promise<{ data: Uint8Array; isFmp4: boolean }> {
  const fetchFn = options?.fetchImpl ?? globalThis.fetch.bind(globalThis);
  const fetchHeaders: HeadersInit = {};
  const baseInit: RequestInit = {
    credentials: "include",
    headers: fetchHeaders,
    referrer: options?.referrer || undefined,
    signal: options?.signal,
  };

  const firstRes = await fetchFn(playlistUrl, baseInit);
  if (!firstRes.ok) {
    throw new Error(`HLS playlist HTTP ${firstRes.status}`);
  }
  let mediaPlaylistUrl = firstRes.url || playlistUrl;
  let playlistText = await firstRes.text();

  if (isHlsMasterPlaylist(playlistText)) {
    const variants = parseHlsMasterPlaylist(playlistText, mediaPlaylistUrl);
    if (variants.length === 0) {
      throw new Error("HLS master playlist contains no stream variants");
    }
    const best = variants[0];
    const variantRes = await fetchFn(best.url, baseInit);
    if (!variantRes.ok) {
      throw new Error(`HLS media variant HTTP ${variantRes.status}`);
    }
    mediaPlaylistUrl = variantRes.url || best.url;
    playlistText = await variantRes.text();
  }

  const parsed = parseHlsMediaPlaylist(playlistText, mediaPlaylistUrl);
  if (parsed.segments.length === 0) {
    throw new Error("HLS media playlist contains zero downloadable segments");
  }

  for (const seg of parsed.segments) {
    if (seg.key && seg.key.method !== "NONE" && seg.key.method !== "AES-128") {
      throw new Error(`Unsupported DRM encryption method: ${seg.key.method}`);
    }
  }

  const keyCache = new Map<string, Uint8Array>();
  const getKeyBytes = async (uri: string): Promise<Uint8Array> => {
    const cached = keyCache.get(uri);
    if (cached) return cached;
    const res = await fetchFn(uri, baseInit);
    if (!res.ok) {
      throw new Error(`HLS key fetch failed with HTTP ${res.status}`);
    }
    const bytes = new Uint8Array(await res.arrayBuffer());
    keyCache.set(uri, bytes);
    return bytes;
  };

  const chunks: Array<Uint8Array | null> = new Array(
    parsed.segments.length + (parsed.initSegmentUrl ? 1 : 0),
  ).fill(null);

  let offsetIndex = 0;
  let bytesDownloaded = 0;
  if (parsed.initSegmentUrl) {
    const initRes = await fetchFn(parsed.initSegmentUrl, baseInit);
    if (!initRes.ok) {
      throw new Error(`HLS init segment HTTP ${initRes.status}`);
    }
    const initBytes = new Uint8Array(await initRes.arrayBuffer());
    chunks[0] = initBytes;
    bytesDownloaded += initBytes.byteLength;
    offsetIndex = 1;
  }

  let completed = 0;
  let cursor = 0;
  const concurrency = Math.min(4, parsed.segments.length);

  const worker = async () => {
    while (true) {
      const idx = cursor;
      cursor += 1;
      if (idx >= parsed.segments.length) return;

      const seg = parsed.segments[idx];
      const segRes = await fetchFn(seg.url, baseInit);
      if (!segRes.ok) {
        throw new Error(`HLS segment ${idx + 1} HTTP ${segRes.status}`);
      }
      let segBytes: Uint8Array = new Uint8Array(await segRes.arrayBuffer());

      if (seg.key?.method === "AES-128" && seg.key.uri) {
        const keyBytes = await getKeyBytes(seg.key.uri);
        const iv = seg.key.iv ?? buildSequenceIv(seg.sequence);
        segBytes = await decryptAes128Segment(segBytes, keyBytes, iv);
      }

      chunks[offsetIndex + idx] = segBytes;
      completed += 1;
      bytesDownloaded += segBytes.byteLength;

      options?.onProgress?.({
        downloadedSegments: completed,
        totalSegments: parsed.segments.length,
        percent: Math.round((completed / parsed.segments.length) * 100),
        bytesDownloaded,
      });
    }
  };

  await Promise.all(Array.from({ length: concurrency }, () => worker()));

  const totalBytes = chunks.reduce(
    (sum, c) => sum + (c ? c.byteLength : 0),
    0,
  );
  const assembled = new Uint8Array(totalBytes);
  let pos = 0;
  for (const chunk of chunks) {
    if (!chunk) continue;
    assembled.set(chunk, pos);
    pos += chunk.byteLength;
  }

  return {
    data: assembled,
    isFmp4: Boolean(parsed.initSegmentUrl),
  };
}
