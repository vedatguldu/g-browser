/* -*- indent-tabs-mode: nil; js-indent-level: 2 -*-
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

import { createSignal } from "solid-js";
import {
  buildMarkdownWithFrontmatter,
  type DefuddleClipInput,
  saveClipToGBrowserNotes,
} from "./clipper-tiptap.ts";
import { deduplicateTargetFilePath } from "../media-downloader/ffmpeg-studio.ts";

export type ReaderTheme = "light" | "sepia" | "dark";
export type ReaderFont = "sans" | "serif" | "mono";

export interface ReaderArticle extends DefuddleClipInput {
  readingMinutes: number;
}

const [activeArticle, setActiveArticle] = createSignal<ReaderArticle | null>(
  null,
);
export { activeArticle, setActiveArticle };

export const READER_PREFS = {
  branch: "gbrowser.reader.",
  theme: "gbrowser.reader.theme",
  fontFamily: "gbrowser.reader.fontFamily",
  fontSize: "gbrowser.reader.fontSize",
  lineHeight: "gbrowser.reader.lineHeight",
  includeMetadata: "gbrowser.reader.includeMetadata",
} as const;

export function readReaderStylePrefs(): {
  theme: ReaderTheme;
  fontFamily: ReaderFont;
  fontSize: number;
  lineHeight: number;
} {
  let theme: ReaderTheme = "sepia";
  let fontFamily: ReaderFont = "sans";
  let fontSize = 18;
  let lineHeight = 175;
  try {
    const rawTheme = Services.prefs.getStringPref(READER_PREFS.theme, "sepia");
    if (rawTheme === "light" || rawTheme === "sepia" || rawTheme === "dark") {
      theme = rawTheme;
    }
    const rawFont = Services.prefs.getStringPref(
      READER_PREFS.fontFamily,
      "sans",
    );
    if (rawFont === "sans" || rawFont === "serif" || rawFont === "mono") {
      fontFamily = rawFont;
    }
    fontSize = Math.max(
      14,
      Math.min(28, Services.prefs.getIntPref(READER_PREFS.fontSize, 18)),
    );
    lineHeight = Math.max(
      130,
      Math.min(220, Services.prefs.getIntPref(READER_PREFS.lineHeight, 175)),
    );
  } catch {
    // Use defaults
  }
  return { theme, fontFamily, fontSize, lineHeight };
}

export async function extractActiveTabArticle(): Promise<{
  ok: boolean;
  article?: ReaderArticle;
  error?: string;
}> {
  try {
    // deno-lint-ignore no-explicit-any
    const selectedBrowser = (globalThis as any).gBrowser?.selectedBrowser;
    const uriSpec = String(selectedBrowser?.currentURI?.spec ?? "");
    if (!/^https?:\/\//i.test(uriSpec)) {
      return {
        ok: false,
        error: "Okuma Modu ve Web Kırpıcı yalnızca web sayfalarında (http/https) kullanılabilir.",
      };
    }

    const actor =
      selectedBrowser?.browsingContext?.currentWindowGlobal?.getActor?.(
        "NRPageAssist",
      );
    if (!actor?.sendQuery) {
      return {
        ok: false,
        error: "Sayfa henüz tam yüklenmedi. Lütfen birkaç saniye bekleyip tekrar deneyin.",
      };
    }

    const res = (await actor.sendQuery("PageAssist:ExtractArticle")) as
      | (DefuddleClipInput & { ok: boolean; error?: string })
      | null;

    if (!res?.ok) {
      return {
        ok: false,
        error:
          res?.error ||
          "Bu sayfada okunabilir makale içeriği algılanamadı.",
      };
    }

    const words =
      res.wordCount && res.wordCount > 0
        ? res.wordCount
        : (res.contentMarkdown || res.contentHtml)
            .replace(/<[^>]+>/g, " ")
            .trim()
            .split(/\s+/)
            .filter(Boolean).length;

    return {
      ok: true,
      article: {
        ...res,
        wordCount: words,
        readingMinutes: Math.max(1, Math.round(words / 210)),
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function openReaderModeForActiveTab(): Promise<{
  ok: boolean;
  error?: string;
}> {
  const extracted = await extractActiveTabArticle();
  if (!extracted.ok || !extracted.article) {
    return { ok: false, error: extracted.error };
  }
  setActiveArticle(extracted.article);
  return { ok: true };
}

export function closeReaderMode(): void {
  stopSpeechSynthesis();
  setActiveArticle(null);
}

export async function clipActiveTabToNotes(): Promise<{
  ok: boolean;
  title?: string;
  error?: string;
}> {
  const current = activeArticle();
  if (current) {
    const saved = saveClipToGBrowserNotes(current);
    return { ok: saved.ok, title: current.title, error: saved.error };
  }
  const extracted = await extractActiveTabArticle();
  if (!extracted.ok || !extracted.article) {
    return { ok: false, error: extracted.error };
  }
  const saved = saveClipToGBrowserNotes(extracted.article);
  return {
    ok: saved.ok,
    title: extracted.article.title,
    error: saved.error,
  };
}

export async function exportArticleAsMarkdownFile(
  article?: ReaderArticle | null,
): Promise<{ ok: boolean; path?: string; error?: string }> {
  try {
    let target = article ?? activeArticle();
    if (!target) {
      const extracted = await extractActiveTabArticle();
      if (!extracted.ok || !extracted.article) {
        return { ok: false, error: extracted.error };
      }
      target = extracted.article;
    }

    const markdownText = buildMarkdownWithFrontmatter(target);
    const { Downloads } = ChromeUtils.importESModule(
      "resource://gre/modules/Downloads.sys.mjs",
    );
    const downloadsDir = await Downloads.getPreferredDownloadsDirectory();
    const targetPath = await deduplicateTargetFilePath(
      downloadsDir,
      target.title || "g-browser-makale",
      "md",
    );
    const encoded = new TextEncoder().encode(markdownText);
    await IOUtils.write(targetPath, encoded, { tmpPath: `${targetPath}.tmp` });
    return { ok: true, path: targetPath };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export function openGBrowserNotesTab(): void {
  try {
    // deno-lint-ignore no-explicit-any
    const gBrowser = (globalThis as any).gBrowser;
    if (gBrowser?.addTrustedTab) {
      gBrowser.addTrustedTab("chrome://noraneko-notes/content/index.html");
    }
  } catch {
    // Ignore
  }
}

export function stopSpeechSynthesis(): void {
  try {
    globalThis.speechSynthesis?.cancel();
  } catch {
    // Ignore if platform TTS service is unavailable
  }
}

function escapeHtmlText(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function sanitizeReaderHtml(rawHtml: string): string {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawHtml, "text/html");
    const forbidden = doc.querySelectorAll(
      "script, iframe, object, embed, form, input, button, link, meta, base, style",
    );
    for (const el of Array.from(forbidden)) {
      el.remove();
    }
    for (const el of Array.from(doc.querySelectorAll("*"))) {
      for (const attr of Array.from(el.attributes)) {
        const name = attr.name.toLowerCase();
        const val = attr.value.trim().toLowerCase();
        if (
          name.startsWith("on") ||
          name === "srcdoc" ||
          ((name === "href" || name === "src" || name === "xlink:href") &&
            (val.startsWith("javascript:") || val.startsWith("vbscript:")))
        ) {
          el.removeAttribute(attr.name);
        }
      }
      if (el.tagName.toLowerCase() === "a") {
        el.setAttribute("target", "_blank");
        el.setAttribute("rel", "noopener noreferrer");
      }
    }
    return doc.body?.innerHTML ?? "";
  } catch {
    return "";
  }
}

export function buildSandboxedReaderSrcDoc(
  article: ReaderArticle,
  style: {
    theme: ReaderTheme;
    fontFamily: ReaderFont;
    fontSize: number;
    lineHeight: number;
  },
): string {
  const palettes: Record<
    ReaderTheme,
    { bg: string; fg: string; muted: string; surface: string; link: string; border: string }
  > = {
    light: {
      bg: "#ffffff",
      fg: "#111827",
      muted: "#4b5563",
      surface: "#f3f4f6",
      link: "#1d4ed8",
      border: "#e5e7eb",
    },
    sepia: {
      bg: "#f8f1e3",
      fg: "#2c221e",
      muted: "#5c4b43",
      surface: "#efe5d1",
      link: "#9a3412",
      border: "#dfd2b8",
    },
    dark: {
      bg: "#121417",
      fg: "#e5e7eb",
      muted: "#9ca3af",
      surface: "#1e2228",
      link: "#60a5fa",
      border: "#2d333b",
    },
  };

  const fonts: Record<ReaderFont, string> = {
    sans: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    serif: 'Georgia, Cambria, "Times New Roman", Times, serif',
    mono: 'ui-monospace, SFMono-Regular, Consolas, "Liberation Mono", monospace',
  };

  const p = palettes[style.theme];
  const fontStack = fonts[style.fontFamily];
  const safeBody = sanitizeReaderHtml(article.contentHtml);
  const byline = [
    article.author,
    article.site || article.domain,
    article.published,
    `${article.readingMinutes} dk okuma (${article.wordCount} kelime)`,
  ]
    .filter((part): part is string => typeof part === "string" && part.length > 0)
    .map(escapeHtmlText)
    .join(" · ");

  const readerCss = `
  :root { color-scheme: ${style.theme === "dark" ? "dark" : "light"}; }
  body {
    margin: 0;
    padding: 36px 24px 72px;
    background: ${p.bg};
    color: ${p.fg};
    font-family: ${fontStack};
    font-size: ${style.fontSize}px;
    line-height: ${(style.lineHeight / 100).toFixed(2)};
  }
  main {
    max-width: 720px;
    margin: 0 auto;
  }
  header {
    border-bottom: 1px solid ${p.border};
    padding-bottom: 18px;
    margin-bottom: 26px;
  }
  h1.reader-title {
    font-size: 1.75em;
    line-height: 1.25;
    margin: 0 0 10px;
  }
  .reader-meta {
    font-size: 0.82em;
    color: ${p.muted};
  }
  a { color: ${p.link}; text-decoration: underline; }
  img, figure { max-width: 100%; height: auto; border-radius: 8px; }
  pre, code {
    background: ${p.surface};
    border-radius: 6px;
    font-family: ui-monospace, Consolas, monospace;
  }
  pre { padding: 14px; overflow-x: auto; border: 1px solid ${p.border}; }
  code { padding: 2px 5px; font-size: 0.9em; }
  pre code { padding: 0; border: none; }
  blockquote {
    margin: 18px 0;
    padding: 10px 16px;
    border-left: 4px solid ${p.link};
    background: ${p.surface};
    border-radius: 0 6px 6px 0;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    margin: 18px 0;
  }
  th, td {
    border: 1px solid ${p.border};
    padding: 8px 10px;
    text-align: left;
  }
`;

  return [
    "<!DOCTYPE html>",
    '<html lang="tr">',
    "<head>",
    '<meta charset="utf-8">',
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https: http: data:; style-src 'unsafe-inline';">`,
    `<title>${escapeHtmlText(article.title)}</title>`,
    `<style>${readerCss}</style>`,
    "</head>",
    "<body>",
    '  <main role="main">',
    "    <header>",
    `      <h1 class="reader-title">${escapeHtmlText(article.title)}</h1>`,
    `      <div class="reader-meta">${byline}</div>`,
    "    </header>",
    `    <article>${safeBody}</article>`,
    "  </main>",
    "</body>",
    "</html>",
  ].join("\n");
}
