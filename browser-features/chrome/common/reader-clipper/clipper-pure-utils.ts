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

export interface DomNodeLike {
  nodeType: number;
  nodeValue?: string | null;
  tagName?: string;
  textContent?: string | null;
  childNodes?: ArrayLike<DomNodeLike>;
  children?: ArrayLike<DomNodeLike>;
  getAttribute?: (name: string) => string | null;
  querySelectorAll?: (selector: string) => ArrayLike<DomNodeLike>;
}

function inlineFromElement(
  node: DomNodeLike,
  activeMarks: TiptapMark[] = [],
): TiptapNode[] {
  if (node.nodeType === 3) {
    const val = String(node.nodeValue ?? "");
    if (!val) return [];
    const created = textNode(val, activeMarks);
    return created ? [created] : [];
  }
  if (node.nodeType !== 1) return [];

  const tag = String(node.tagName ?? "").toLowerCase();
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
  for (const child of Array.from(node.childNodes ?? [])) {
    out.push(...inlineFromElement(child, nextMarks));
  }

  if (tag === "a") {
    const href = String(node.getAttribute?.("href") ?? "").trim();
    const labelText = String(node.textContent ?? "").trim();
    if (/^https?:\/\//i.test(href) && href !== labelText) {
      const suffix = textNode(` (${href})`, activeMarks);
      if (suffix) out.push(suffix);
    }
  }

  return out;
}

export function blocksFromDomElement(container: DomNodeLike): TiptapNode[] {
  const blocks: TiptapNode[] = [];

  for (const child of Array.from<DomNodeLike>(container.childNodes ?? [])) {
    if (child.nodeType === 3) {
      const trimmed = String(child.nodeValue ?? "").trim();
      if (trimmed) {
        blocks.push({
          type: "paragraph",
          content: [{ type: "text", text: trimmed }],
        });
      }
      continue;
    }
    if (child.nodeType !== 1) continue;

    const tag = String(child.tagName ?? "").toLowerCase();
    if (tag === "script" || tag === "style" || tag === "noscript") continue;

    if (/^h[1-6]$/.test(tag)) {
      const level = Math.max(1, Math.min(3, Number(tag.slice(1))));
      const inline = inlineFromElement(child);
      if (inline.length > 0) {
        blocks.push({ type: "heading", attrs: { level }, content: inline });
      }
      continue;
    }

    if (tag === "p") {
      const imgs = child.querySelectorAll?.("img") ?? [];
      if (imgs.length > 0 && String(child.textContent ?? "").trim() === "") {
        for (const img of Array.from<DomNodeLike>(imgs)) {
          const src = String(img.getAttribute?.("src") ?? "").trim();
          if (/^https?:\/\/|^data:image\//i.test(src)) {
            blocks.push({
              type: "image",
              attrs: {
                src,
                alt: img.getAttribute?.("alt") || null,
                title: img.getAttribute?.("title") || null,
              },
            });
          }
        }
        continue;
      }
      const inline = inlineFromElement(child);
      if (inline.length > 0) {
        blocks.push({ type: "paragraph", content: inline });
      }
      continue;
    }

    if (tag === "img") {
      const src = String(child.getAttribute?.("src") ?? "").trim();
      if (/^https?:\/\/|^data:image\//i.test(src)) {
        blocks.push({
          type: "image",
          attrs: {
            src,
            alt: child.getAttribute?.("alt") || null,
            title: child.getAttribute?.("title") || null,
          },
        });
      }
      continue;
    }

    if (tag === "pre") {
      const codeText = String(child.textContent ?? "")
        .replace(/\r\n/g, "\n")
        .trimEnd();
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
      const inner = blocksFromDomElement(child);
      if (inner.length > 0) {
        blocks.push({ type: "blockquote", content: inner });
      } else {
        const txt = String(child.textContent ?? "").trim();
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
      for (const li of Array.from<DomNodeLike>(child.children ?? [])) {
        if (String(li.tagName ?? "").toLowerCase() !== "li") continue;
        const liBlocks = blocksFromDomElement(li);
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

    const nested = blocksFromDomElement(child);
    if (nested.length > 0) {
      blocks.push(...nested);
    } else {
      const inline = inlineFromElement(child);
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
  // deno-lint-ignore no-explicit-any
  domParserFactory?: () => any,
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
      // deno-lint-ignore no-explicit-any
      const DefaultParser = (globalThis as any).DOMParser;
      const parser = domParserFactory
        ? domParserFactory()
        : DefaultParser
        ? new DefaultParser()
        : null;
      const parsedDoc = parser?.parseFromString(clip.contentHtml, "text/html");
      if (parsedDoc?.body) {
        bodyBlocks = blocksFromDomElement(parsedDoc.body);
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
