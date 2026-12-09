// SPDX-License-Identifier: MPL-2.0
// @colocated-env browser

import {
  assert,
  assertEquals,
  type TestCase,
} from "../../../test/utils/test_harness.ts";
import {
  downloadHlsStreamToBytes,
  isHlsMasterPlaylist,
  parseHlsMasterPlaylist,
  parseHlsMediaPlaylist,
} from "../hls-downloader.ts";
import {
  buildGifArgs,
  buildMp3Args,
  buildTrimArgs,
  parseTimestampSeconds,
} from "../ffmpeg-studio.ts";
import {
  buildMediaDedupeKey,
  cleanTabMediaTitle,
  clearMediaForTab,
  fileExtensionFor,
  getMediaItemsForBrowser,
  handleTabNavigation,
  ingestDomMediaUrls,
  normalizeMimeFormat,
} from "../media-detector.ts";
import {
  createFFmpegWorkerBlobUrl,
  FFMPEG_CORE_JS_SHA256,
  FFMPEG_CORE_WASM_SHA256,
  FFmpeg,
} from "#libs/vendor/ffmpeg/mod.ts";

function testHlsPlaylistParsing(): void {
  const master = [
    "#EXTM3U",
    '#EXT-X-STREAM-INF:BANDWIDTH=1200000,RESOLUTION=1280x720',
    "720p/prog.m3u8",
    '#EXT-X-STREAM-INF:BANDWIDTH=3500000,RESOLUTION=1920x1080',
    "https://cdn.example.com/1080p/prog.m3u8",
  ].join("\n");

  assert(isHlsMasterPlaylist(master), "Should detect master playlist");
  const variants = parseHlsMasterPlaylist(
    master,
    "https://cdn.example.com/live/master.m3u8",
  );
  assertEquals(variants.length, 2, "Should parse 2 variants");
  assertEquals(variants[0].bandwidth, 3500000, "Highest bandwidth first");
  assertEquals(
    variants[0].url,
    "https://cdn.example.com/1080p/prog.m3u8",
    "Absolute URL preserved",
  );
  assertEquals(
    variants[1].url,
    "https://cdn.example.com/live/720p/prog.m3u8",
    "Relative URL resolved against base",
  );

  const media = [
    "#EXTM3U",
    "#EXT-X-MEDIA-SEQUENCE:10",
    '#EXT-X-MAP:URI="init.mp4"',
    '#EXT-X-KEY:METHOD=AES-128,URI="key.bin",IV=0x0000000000000000000000000000000a',
    "#EXTINF:4.0,",
    "seg10.m4s",
    "#EXTINF:4.0,",
    "seg11.m4s",
    "#EXT-X-ENDLIST",
  ].join("\n");

  const parsed = parseHlsMediaPlaylist(
    media,
    "https://cdn.example.com/1080p/prog.m3u8",
  );
  assertEquals(
    parsed.initSegmentUrl,
    "https://cdn.example.com/1080p/init.mp4",
    "fMP4 init map parsed",
  );
  assertEquals(parsed.segments.length, 2, "2 segments parsed");
  assertEquals(parsed.segments[0].sequence, 10, "Sequence tracked");
  assertEquals(parsed.segments[1].sequence, 11, "Sequence incremented");
  assertEquals(parsed.segments[0].key?.method, "AES-128", "AES-128 key parsed");
  assertEquals(parsed.isEndList, true, "ENDLIST parsed");
}

async function testHlsAes128Assembly(): Promise<void> {
  const rawKey = new Uint8Array(16);
  for (let i = 0; i < 16; i++) rawKey[i] = i + 1;
  const iv = new Uint8Array(16);
  iv[15] = 7;

  const plainSeg1 = new TextEncoder().encode("HELLO-HLS-SEGMENT-1-DATA");
  const plainSeg2 = new TextEncoder().encode("-AND-SEGMENT-2-PAYLOAD!");

  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    rawKey,
    { name: "AES-CBC" },
    false,
    ["encrypt"],
  );
  const enc1 = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-CBC", iv: iv as BufferSource },
      cryptoKey,
      plainSeg1 as BufferSource,
    ),
  );
  const enc2 = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-CBC", iv: iv as BufferSource },
      cryptoKey,
      plainSeg2 as BufferSource,
    ),
  );

  const masterText = [
    "#EXTM3U",
    "#EXT-X-STREAM-INF:BANDWIDTH=2000000",
    "stream.m3u8",
  ].join("\n");

  const mediaText = [
    "#EXTM3U",
    '#EXT-X-KEY:METHOD=AES-128,URI="secret.key",IV=0x00000000000000000000000000000007',
    "#EXTINF:2.0,",
    "s1.ts",
    "#EXTINF:2.0,",
    "s2.ts",
    "#EXT-X-ENDLIST",
  ].join("\n");

  const mockFetch: typeof fetch = (input) => {
    const url = String(input);
    if (url.endsWith("master.m3u8")) {
      return Promise.resolve(new Response(masterText, { status: 200 }));
    }
    if (url.endsWith("stream.m3u8")) {
      return Promise.resolve(new Response(mediaText, { status: 200 }));
    }
    if (url.endsWith("secret.key")) {
      return Promise.resolve(new Response(rawKey, { status: 200 }));
    }
    if (url.endsWith("s1.ts")) {
      return Promise.resolve(new Response(enc1, { status: 200 }));
    }
    if (url.endsWith("s2.ts")) {
      return Promise.resolve(new Response(enc2, { status: 200 }));
    }
    return Promise.resolve(new Response("not found", { status: 404 }));
  };

  let lastPercent = 0;
  const assembled = await downloadHlsStreamToBytes(
    "https://video.example.com/hls/master.m3u8",
    {
      fetchImpl: mockFetch,
      onProgress: (p) => {
        lastPercent = p.percent;
      },
    },
  );

  assertEquals(lastPercent, 100, "Progress reached 100%");
  assertEquals(assembled.isFmp4, false, "TS stream is not fMP4");
  const decoded = new TextDecoder().decode(assembled.data);
  assertEquals(
    decoded,
    "HELLO-HLS-SEGMENT-1-DATA-AND-SEGMENT-2-PAYLOAD!",
    "Decrypted and concatenated segments match exact plaintext",
  );
}

function testMimeAndDedupeFixes(): void {
  assertEquals(
    normalizeMimeFormat('video/mp4; codecs="avc1.42E01E, mp4a.40.2"', "https://cdn.example.com/play", "video"),
    "MP4",
    "Strips codecs parameter cleanly",
  );
  assertEquals(
    normalizeMimeFormat("audio/mpeg; charset=binary", "https://cdn.example.com/track", "audio"),
    "MP3",
    "Maps audio/mpeg to MP3",
  );
  assertEquals(
    normalizeMimeFormat("video/quicktime", "https://cdn.example.com/clip", "video"),
    "MOV",
    "Maps quicktime to MOV",
  );

  const k1 = buildMediaDedupeKey(
    "https://cdn.example.com/playback?id=101&token=ephemeralA&expires=111",
  );
  const k2 = buildMediaDedupeKey(
    "https://cdn.example.com/playback?id=101&token=ephemeralB&expires=222",
  );
  const k3 = buildMediaDedupeKey(
    "https://cdn.example.com/playback?id=202&token=ephemeralA&expires=111",
  );
  assertEquals(k1, k2, "Refreshed token for same video ID deduplicates");
  assert(k1 !== k3, "Different video IDs on same endpoint do NOT collide");

  assertEquals(
    cleanTabMediaTitle("(3) Harika Belgesel - YouTube"),
    "Harika Belgesel",
    "Cleans notification count and platform suffix",
  );
  assertEquals(
    fileExtensionFor({
      id: "1",
      dedupeKey: "k",
      url: "https://x/a.m3u8",
      title: "t",
      type: "stream",
      format: "HLS (M3U8)",
      timestamp: 0,
    }),
    "ts",
    "HLS stream saves as playable TS instead of .m3u8 text file",
  );
}

function testSpaNavigationAndDomIngest(): void {
  const fakeBrowser = {
    browserId: 987654,
    contentTitle: "Demo Clip - Vimeo",
    currentURI: { spec: "https://vimeo.com/watch?v=first" },
  };
  const fakeGBrowser = {
    browsers: [fakeBrowser],
    selectedBrowser: fakeBrowser,
    getTabForBrowser: () => ({ label: "Demo Clip - Vimeo" }),
  };

  clearMediaForTab(987654);
  handleTabNavigation(987654, "https://vimeo.com/watch?v=first", false);
  ingestDomMediaUrls(fakeBrowser, fakeGBrowser, [
    "https://cdn.vimeo.com/files/clip_one.mp4",
  ]);
  assertEquals(getMediaItemsForBrowser(987654).length, 1, "DOM media ingested");

  // Same-URL hash change must NOT wipe detected media
  handleTabNavigation(987654, "https://vimeo.com/watch?v=first#t=30s", true);
  assertEquals(
    getMediaItemsForBrowser(987654).length,
    1,
    "Hash jump preserves media",
  );

  // SPA navigation to a different video URL MUST clear stale media
  handleTabNavigation(987654, "https://vimeo.com/watch?v=second", true);
  assertEquals(
    getMediaItemsForBrowser(987654).length,
    0,
    "SPA video change clears stale media",
  );
  clearMediaForTab(987654);
}

function testFFmpegVendorAndCommandBuilders(): void {
  assertEquals(parseTimestampSeconds("01:30"), 90, "mm:ss parsed");
  assertEquals(parseTimestampSeconds("01:02:03.5"), 3723.5, "hh:mm:ss.ms parsed");

  assertEquals(
    JSON.stringify(buildMp3Args("in.mp4", "out.mp3", 192)),
    JSON.stringify(["-i", "in.mp4", "-vn", "-acodec", "libmp3lame", "-b:a", "192k", "out.mp3"]),
    "MP3 args match official FFmpeg CLI",
  );
  assertEquals(
    JSON.stringify(buildTrimArgs("in.mp4", "out.mp4", "00:10", "15", false)),
    JSON.stringify(["-ss", "10", "-i", "in.mp4", "-t", "15", "-c", "copy", "out.mp4"]),
    "Lossless trim args",
  );
  const gifArgs = buildGifArgs("in.mp4", "out.gif", "5", "4", 480, 12);
  assert(
    gifArgs.some((a) => a.includes("palettegen") && a.includes("paletteuse")),
    "GIF args use 2-stream palettegen/paletteuse filter",
  );

  const ffmpeg = new FFmpeg();
  assert(typeof ffmpeg.load === "function", "Official FFmpeg class instantiated");
  assert(typeof ffmpeg.exec === "function", "Official FFmpeg exec method present");
  assertEquals(FFMPEG_CORE_JS_SHA256.length, 64, "Pinned SHA-256 for core JS");
  assertEquals(FFMPEG_CORE_WASM_SHA256.length, 64, "Pinned SHA-256 for core WASM");

  const blobUrl = createFFmpegWorkerBlobUrl();
  assert(blobUrl.startsWith("blob:"), "Self-contained worker Blob URL created");
  URL.revokeObjectURL(blobUrl);
}

export async function runAllTests(): Promise<void> {
  const tests: TestCase[] = [
    { name: "HLS master & media playlist parsing", fn: testHlsPlaylistParsing },
    { name: "HLS AES-128 segment decryption and assembly", fn: testHlsAes128Assembly },
    { name: "MIME normalization and query-aware dedupe keys", fn: testMimeAndDedupeFixes },
    { name: "SPA navigation cleanup and DOM media ingestion", fn: testSpaNavigationAndDomIngest },
    { name: "Vendored MIT FFmpeg.wasm & studio command builders", fn: testFFmpegVendorAndCommandBuilders },
  ];

  const { runTests } = await import("../../../test/utils/test_harness.ts");
  await runTests("mediaDownloader.test.ts", tests);
}
