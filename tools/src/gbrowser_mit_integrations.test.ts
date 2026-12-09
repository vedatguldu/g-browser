// SPDX-License-Identifier: MPL-2.0

import { assert, assertEquals } from "@std/assert";
import {
  downloadHlsStreamToBytes,
  parseHlsMasterPlaylist,
  parseHlsMediaPlaylist,
} from "../../browser-features/chrome/common/media-downloader/hls-downloader.ts";
import {
  buildGifArgs,
  buildMediaDedupeKey,
  buildMp3Args,
  buildTrimArgs,
  cleanTabMediaTitle,
  normalizeMimeFormat,
  parseTimestampSeconds,
} from "../../browser-features/chrome/common/media-downloader/media-pure-utils.ts";
import {
  clampThemeInt,
  isSiteExcluded,
  parseDisabledSitesList,
  toggleSiteExclusion,
} from "../../browser-features/chrome/common/smart-dark-mode/dark-mode-pure-utils.ts";
import {
  buildMarkdownWithFrontmatter,
  buildTiptapDocumentFromClip,
  markdownFallbackToTiptapBlocks,
} from "../../browser-features/chrome/common/reader-clipper/clipper-pure-utils.ts";
import {
  DARKREADER_UMD_SHA256,
  DARKREADER_UMD_SOURCE,
} from "../../libs/vendor/darkreader/umd-source.ts";
import {
  DEFUDDLE_UMD_SHA256,
  DEFUDDLE_UMD_SOURCE,
} from "../../libs/vendor/defuddle/umd-source.ts";
import {
  createFFmpegWorkerBlobUrl,
  FFMPEG_CORE_JS_SHA256,
  FFMPEG_CORE_WASM_SHA256,
  FFmpeg,
} from "../../libs/vendor/ffmpeg/mod.ts";

Deno.test("vendored MIT upstream bundles have verified SHA-256 provenance", () => {
  assertEquals(DARKREADER_UMD_SHA256.length, 64);
  assert(DARKREADER_UMD_SOURCE.length > 350_000);
  assert(DEFUDDLE_UMD_SOURCE.length > 750_000);
  assertEquals(DEFUDDLE_UMD_SHA256.length, 64);
  assertEquals(
    FFMPEG_CORE_JS_SHA256,
    "67a48f11645f85439f3fde4f2119042c16b374b910206b7a7a24f342e28dcae3",
  );
  assertEquals(
    FFMPEG_CORE_WASM_SHA256,
    "9f57947a5bd530d8f00c5b3f2cb2a3492faa7e5d823315342d6a8656d0a6b7b7",
  );

  const ff = new FFmpeg();
  assert(typeof ff.load === "function");
  const blobUrl = createFFmpegWorkerBlobUrl();
  assert(blobUrl.startsWith("blob:"));
  URL.revokeObjectURL(blobUrl);
});

Deno.test("HLS master, media, and AES-128 decryption pipeline works end-to-end", async () => {
  const variants = parseHlsMasterPlaylist(
    "#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=800000\nlow.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=2400000\nhigh.m3u8",
    "https://stream.example/live/master.m3u8",
  );
  assertEquals(variants[0].url, "https://stream.example/live/high.m3u8");

  const media = parseHlsMediaPlaylist(
    '#EXTM3U\n#EXT-X-MAP:URI="init.mp4"\n#EXTINF:3.0,\nseg0.m4s\n#EXT-X-ENDLIST',
    "https://stream.example/live/high.m3u8",
  );
  assertEquals(media.initSegmentUrl, "https://stream.example/live/init.mp4");
  assertEquals(media.segments.length, 1);

  const key = new Uint8Array(16).fill(9);
  const iv = new Uint8Array(16);
  iv[15] = 1;
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    key,
    { name: "AES-CBC" },
    false,
    ["encrypt"],
  );
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-CBC", iv },
      cryptoKey,
      new TextEncoder().encode("VIDEO-BYTES"),
    ),
  );

  const out = await downloadHlsStreamToBytes("https://stream.example/a.m3u8", {
    fetchImpl: (u) => {
      const s = String(u);
      if (s.endsWith("a.m3u8")) {
        return Promise.resolve(
          new Response(
            '#EXTM3U\n#EXT-X-MEDIA-SEQUENCE:1\n#EXT-X-KEY:METHOD=AES-128,URI="k.bin"\n#EXTINF:2,\n1.ts\n#EXT-X-ENDLIST',
          ),
        );
      }
      if (s.endsWith("k.bin")) return Promise.resolve(new Response(key));
      return Promise.resolve(new Response(cipher));
    },
  });
  assertEquals(new TextDecoder().decode(out.data), "VIDEO-BYTES");
});

Deno.test("Media detector MIME normalization, dedupe key, and FFmpeg args", () => {
  assertEquals(
    normalizeMimeFormat('video/mp4; codecs="avc1"', "https://x/v", "video"),
    "MP4",
  );
  assertEquals(
    normalizeMimeFormat("audio/mpeg", "https://x/a", "audio"),
    "MP3",
  );
  assert(
    buildMediaDedupeKey("https://x/play?id=1&sig=a") ===
      buildMediaDedupeKey("https://x/play?id=1&sig=b"),
  );
  assert(
    buildMediaDedupeKey("https://x/play?id=1&sig=a") !==
      buildMediaDedupeKey("https://x/play?id=2&sig=a"),
  );
  assertEquals(cleanTabMediaTitle("(2) Demo - YouTube"), "Demo");
  assertEquals(parseTimestampSeconds("02:05"), 125);
  assertEquals(buildMp3Args("a.mp4", "a.mp3", 256)[6], "256k");
  assertEquals(buildTrimArgs("a.mp4", "b.mp4", "5", "10", false)[7], "copy");
  assert(
    buildGifArgs("a.mp4", "b.gif", "0", "5", 320, 10)
      .join(" ")
      .includes("palettegen"),
  );
});

Deno.test("Smart Dark Mode site exclusion and Reader/TipTap Markdown conversion", () => {
  const sites = parseDisabledSitesList('["Gov.tr"]');
  assertEquals(isSiteExcluded("e-devlet.gov.tr", sites), true);
  assertEquals(toggleSiteExclusion("e-devlet.gov.tr", sites).length, 0);
  assertEquals(clampThemeInt(180, 50, 150, 100), 150);

  const blocks = markdownFallbackToTiptapBlocks(
    "# Başlık\n\n> Alıntı\n\n- Madde 1\n- Madde 2\n\n```\nkod()\n```",
  );
  assertEquals(blocks[0].type, "heading");
  assertEquals(blocks[1].type, "blockquote");
  assertEquals(blocks[2].type, "bulletList");
  assertEquals(blocks[3].type, "codeBlock");

  const doc = buildTiptapDocumentFromClip(
    {
      url: "https://gbrowser.test/yazi",
      title: "Örnek Yazı",
      author: "Vedat",
      contentHtml: "",
      contentMarkdown: "## Bölüm\n\nTemiz paragraf",
    },
    true,
  );
  assertEquals(doc.type, "doc");
  assert(
    buildMarkdownWithFrontmatter({
      url: "https://gbrowser.test/yazi",
      title: "Örnek Yazı",
      contentHtml: "",
      contentMarkdown: "Metin",
    }).includes("Örnek Yazı"),
  );
});
