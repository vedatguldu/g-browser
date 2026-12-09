/* -*- indent-tabs-mode: nil; js-indent-level: 2 -*-
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

export interface TiptapMark {
  type: "bold" | "italic" | "strike" | "underline" | "code";
}

export interface TiptapNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: TiptapNode[];
  marks?: TiptapMark[];
  text?: string;
}

export interface DefuddleClipInput {
  url: string;
  title: string;
  author?: string;
  site?: string;
  domain?: string;
  published?: string;
  description?: string;
  wordCount?: number;
  contentHtml: string;
  contentMarkdown: string;
}

function textNode(text: string, marks?: TiptapMark[]): TiptapNode | null {
  if (!text) return null;
  const node: TiptapNode = { type: "text", text };
  if (marks && marks.length > 0) {
    node.marks = marks;
  }
  return node;
}

function inlineFromElement(
  node: Node,
  activeMarks: TiptapMark[] = [],
): TiptapNode[] {
  if (node.nodeType === 3) {
    const val = node.nodeValue ?? "";
    if (!val) return [];
    const created = textNode(val, activeMarks);
    return created ? [created] : [];
  }
  if (node.nodeType !== 1) return [];

  const el = node as Element;
  const tag = el.tagName.toLowerCase();

  if (tag === "br") {
    return [{ type: "hardBreak" }];
  }

  let nextMarks = activeMarks;
  const addMark = (type: TiptapMark["type"]) => {
    if (!nextMarks.some((m) => m.type === type)) {
      nextMarks = [...nextMarks, { type }];
    }
  };

  if (tag === "strong" || tag === "b") addMark("bold");
  if (tag === "em" || tag === "i") addMark("italic");
  if (tag === "s" || tag === "del" || tag === "strike") addMark("strike");
  if (tag === "u") addMark("underline");
  if (tag === "code") addMark("code");

  const out: TiptapNode[] = [];
  for (const child of Array.from(el.childNodes)) {
    out.push(...inlineFromElement(child, nextMarks));
  }

  if (tag === "a") {
    const href = (el.getAttribute("href") ?? "").trim();
    const labelText = (el.textContent ?? "").trim();
    if (/^https?:\/\//i.test(href) && href !== labelText) {
      const suffix = textNode(` (${href})`, activeMarks);
      if (suffix) out.push(suffix);
    }
  }

  return out;
}

function blocksFromElement(container: Element): TiptapNode[] {
  const blocks: TiptapNode[] = [];

  for (const child of Array.from(container.childNodes)) {
    if (child.nodeType === 3) {
      const trimmed = (child.nodeValue ?? "").trim();
      if (trimmed) {
        blocks.push({
          type: "paragraph",
          content: [{ type: "text", text: trimmed }],
        });
      }
      continue;
    }
    if (child.nodeType !== 1) continue;

    const el = child as Element;
    const tag = el.tagName.toLowerCase();

    if (tag === "script" || tag === "style" || tag === "noscript") {
      continue;
    }

    if (/^h[1-6]$/.test(tag)) {
      const rawLevel = Number(tag.slice(1));
      const level = Math.max(1, Math.min(3, rawLevel));
      const inline = inlineFromElement(el);
      if (inline.length > 0) {
        blocks.push({
          type: "heading",
          attrs: { level },
          content: inline,
        });
      }
      continue;
    }

    if (tag === "p") {
      const imgs = el.querySelectorAll("img");
      if (imgs.length > 0 && (el.textContent ?? "").trim() === "") {
        for (const img of Array.from(imgs)) {
          const src = (img.getAttribute("src") ?? "").trim();
          if (/^https?:\/\/|^data:image\//i.test(src)) {
            blocks.push({
              type: "image",
              attrs: {
                src,
                alt: img.getAttribute("alt") || null,
                title: img.getAttribute("title") || null,
              },
            });
          }
        }
        continue;
      }
      const inline = inlineFromElement(el);
      if (inline.length > 0) {
        blocks.push({ type: "paragraph", content: inline });
      }
      continue;
    }

    if (tag === "img") {
      const src = (el.getAttribute("src") ?? "").trim();
      if (/^https?:\/\/|^data:image\//i.test(src)) {
        blocks.push({
          type: "image",
          attrs: {
            src,
            alt: el.getAttribute("alt") || null,
            title: el.getAttribute("title") || null,
          },
        });
      }
      continue;
    }

    if (tag === "pre") {
      const codeText = (el.textContent ?? "").replace(/\r\n/g, "\n").trimEnd();
      if (codeText) {
        blocks.push({
          type: "codeBlock",
          attrs: { language: null },
          content: [{ type: "text", text: codeText }],
        });
      }
      continue;
    }

    if (tag === "blockquote") {
      const inner = blocksFromElement(el);
      if (inner.length > 0) {
        blocks.push({ type: "blockquote", content: inner });
      } else {
        const txt = (el.textContent ?? "").trim();
        if (txt) {
          blocks.push({
            type: "blockquote",
            content: [
              { type: "paragraph", content: [{ type: "text", text: txt }] },
            ],
          });
        }
      }
      continue;
    }

    if (tag === "ul" || tag === "ol") {
      const items: TiptapNode[] = [];
      for (const li of Array.from(el.children)) {
        if (li.tagName.toLowerCase() !== "li") continue;
        const liBlocks = blocksFromElement(li);
        if (liBlocks.length > 0) {
          items.push({ type: "listItem", content: liBlocks });
        } else {
          const inline = inlineFromElement(li);
          if (inline.length > 0) {
            items.push({
              type: "listItem",
              content: [{ type: "paragraph", content: inline }],
            });
          }
        }
      }
      if (items.length > 0) {
        blocks.push({
          type: tag === "ol" ? "orderedList" : "bulletList",
          content: items,
        });
      }
      continue;
    }

    if (tag === "hr") {
      blocks.push({ type: "horizontalRule" });
      continue;
    }

    // Container elements (article, section, div, figure, main, etc.)
    const nested = blocksFromElement(el);
    if (nested.length > 0) {
      blocks.push(...nested);
    } else {
      const inline = inlineFromElement(el);
      if (inline.length > 0) {
        blocks.push({ type: "paragraph", content: inline });
      }
    }
  }

  return blocks;
}

export function markdownFallbackToTiptapBlocks(markdown: string): TiptapNode[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: TiptapNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) {
      i += 1;
      continue;
    }

    if (trimmed.startsWith("```")) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      if (codeLines.length > 0) {
        blocks.push({
          type: "codeBlock",
          attrs: { language: null },
          content: [{ type: "text", text: codeLines.join("\n") }],
        });
      }
      continue;
    }

    const headingMatch = /^(#{1,6})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = Math.max(1, Math.min(3, headingMatch[1].length));
      blocks.push({
        type: "heading",
        attrs: { level },
        content: [{ type: "text", text: headingMatch[2].trim() }],
      });
      i += 1;
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: "horizontalRule" });
      i += 1;
      continue;
    }

    if (trimmed.startsWith(">")) {
      const quoteText = trimmed.replace(/^>\s?/, "").trim();
      if (quoteText) {
        blocks.push({
          type: "blockquote",
          content: [
            { type: "paragraph", content: [{ type: "text", text: quoteText }] },
          ],
        });
      }
      i += 1;
      continue;
    }

    if (/^[-*+]\s+/.test(trimmed)) {
      const items: TiptapNode[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        const itemTxt = lines[i].trim().replace(/^[-*+]\s+/, "");
        if (itemTxt) {
          items.push({
            type: "listItem",
            content: [
              { type: "paragraph", content: [{ type: "text", text: itemTxt }] },
            ],
          });
        }
        i += 1;
      }
      if (items.length > 0) {
        blocks.push({ type: "bulletList", content: items });
      }
      continue;
    }

    blocks.push({
      type: "paragraph",
      content: [{ type: "text", text: trimmed }],
    });
    i += 1;
  }

  return blocks;
}

export function buildTiptapDocumentFromClip(
  clip: DefuddleClipInput,
  includeMetadata = true,
  domParserFactory?: () => DOMParser,
): TiptapNode {
  const contentBlocks: TiptapNode[] = [];

  if (includeMetadata) {
    const metaLines: string[] = [];
    if (clip.url) metaLines.push(`Kaynak: ${clip.url}`);
    const byline = [clip.author, clip.site || clip.domain, clip.published]
      .filter(Boolean)
      .join(" · ");
    if (byline) metaLines.push(byline);

    if (metaLines.length > 0) {
      contentBlocks.push({
        type: "blockquote",
        content: metaLines.map((line) => ({
          type: "paragraph",
          content: [{ type: "text", text: line }],
        })),
      });
      contentBlocks.push({ type: "horizontalRule" });
    }
  }

  let bodyBlocks: TiptapNode[] = [];
  if (clip.contentHtml) {
    try {
      const parser = domParserFactory ? domParserFactory() : new DOMParser();
      const parsedDoc = parser.parseFromString(clip.contentHtml, "text/html");
      if (parsedDoc?.body) {
        bodyBlocks = blocksFromElement(parsedDoc.body);
      }
    } catch {
      // Fall back to Markdown parser when DOMParser is unavailable
    }
  }

  if (bodyBlocks.length === 0 && clip.contentMarkdown) {
    bodyBlocks = markdownFallbackToTiptapBlocks(clip.contentMarkdown);
  }

  if (bodyBlocks.length === 0) {
    bodyBlocks = [
      {
        type: "paragraph",
        content: [{ type: "text", text: clip.title || clip.url || "Not" }],
      },
    ];
  }

  return {
    type: "doc",
    content: [...contentBlocks, ...bodyBlocks],
  };
}

export function buildMarkdownWithFrontmatter(clip: DefuddleClipInput): string {
  const header: string[] = ["---"];
  header.push(`title: ${JSON.stringify(clip.title || "Başlıksız")}`);
  if (clip.url) header.push(`source: ${JSON.stringify(clip.url)}`);
  if (clip.author) header.push(`author: ${JSON.stringify(clip.author)}`);
  if (clip.site || clip.domain) {
    header.push(`site: ${JSON.stringify(clip.site || clip.domain)}`);
  }
  if (clip.published) {
    header.push(`published: ${JSON.stringify(clip.published)}`);
  }
  header.push(`clippedAt: ${JSON.stringify(new Date().toISOString())}`);
  header.push("---", "", `# ${clip.title || "Başlıksız"}`, "");
  return `${header.join("\n")}${clip.contentMarkdown || ""}\n`;
}

interface StoredNotesPayload {
  ids: string[];
  titles: string[];
  contents: string[];
  createdAts: number[];
  updatedAts: number[];
}

export function saveClipToGBrowserNotes(
  clip: DefuddleClipInput,
): { ok: boolean; noteId?: string; error?: string } {
  try {
    const includeMeta = Services.prefs.getBoolPref(
      "gbrowser.reader.includeMetadata",
      true,
    );
    const tiptapDoc = buildTiptapDocumentFromClip(clip, includeMeta);
    const serializedDoc = JSON.stringify(tiptapDoc);
    const noteId = Services.uuid
      .generateUUID()
      .toString()
      .replace(/[{}]/g, "");
    const now = Date.now();
    const noteTitle = (clip.title || clip.domain || "Web Kırpması").slice(
      0,
      160,
    );

    const { FloorpNotesStorage } = ChromeUtils.importESModule(
      "resource://noraneko/modules/notes/FloorpNotesStorage.sys.mjs",
    ) as {
      FloorpNotesStorage: {
        getSnapshot(): { value: string | null };
        writeLocal(
          value: string,
          context?: unknown,
          baseValue?: string | null,
        ): unknown;
      };
    };

    const snapshot = FloorpNotesStorage.getSnapshot();
    let existing: StoredNotesPayload = {
      ids: [],
      titles: [],
      contents: [],
      createdAts: [],
      updatedAts: [],
    };
    if (snapshot.value) {
      try {
        const parsed = JSON.parse(snapshot.value) as Partial<StoredNotesPayload>;
        const len = Array.isArray(parsed.titles) ? parsed.titles.length : 0;
        existing = {
          ids:
            Array.isArray(parsed.ids) && parsed.ids.length === len
              ? [...parsed.ids]
              : Array.from({ length: len }, () =>
                  Services.uuid.generateUUID().toString().replace(/[{}]/g, ""),
                ),
          titles: Array.isArray(parsed.titles) ? [...parsed.titles] : [],
          contents: Array.isArray(parsed.contents) ? [...parsed.contents] : [],
          createdAts:
            Array.isArray(parsed.createdAts) && parsed.createdAts.length === len
              ? [...parsed.createdAts]
              : Array.from({ length: len }, () => now),
          updatedAts:
            Array.isArray(parsed.updatedAts) && parsed.updatedAts.length === len
              ? [...parsed.updatedAts]
              : Array.from({ length: len }, () => now),
        };
      } catch {
        // Start clean payload if corrupted
      }
    }

    const updated: StoredNotesPayload = {
      ids: [noteId, ...existing.ids],
      titles: [noteTitle, ...existing.titles],
      contents: [serializedDoc, ...existing.contents],
      createdAts: [now, ...existing.createdAts],
      updatedAts: [now, ...existing.updatedAts],
    };

    FloorpNotesStorage.writeLocal(
      JSON.stringify(updated),
      undefined,
      snapshot.value,
    );
    return { ok: true, noteId };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
