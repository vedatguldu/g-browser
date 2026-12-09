// SPDX-License-Identifier: MPL-2.0
// @colocated-env browser

import {
  assert,
  assertEquals,
  type TestCase,
} from "../../../test/utils/test_harness.ts";
import { Defuddle } from "#libs/vendor/defuddle/mod.ts";
import { DEFUDDLE_UMD_SHA256, DEFUDDLE_UMD_SOURCE } from "#libs/vendor/defuddle/umd-source.ts";
import {
  buildMarkdownWithFrontmatter,
  buildTiptapDocumentFromClip,
} from "../clipper-tiptap.ts";
import {
  buildSandboxedReaderSrcDoc,
  sanitizeReaderHtml,
} from "../reader-service.ts";

function testOfficialDefuddleExtraction(): void {
  assert(
    DEFUDDLE_UMD_SOURCE.length > 700_000,
    "Official Defuddle full bundle embedded",
  );
  assertEquals(DEFUDDLE_UMD_SHA256.length, 64, "Defuddle SHA-256 recorded");

  const sampleHtml = `<!DOCTYPE html>
<html lang="tr">
<head>
  <title>Modern Web Erişilebilirliği Rehberi - Teknoloji Günlüğü</title>
  <meta name="author" content="Vedat Güldü">
</head>
<body>
  <nav class="site-nav"><a href="/">Ana Sayfa</a><a href="/ads">Sponsorlu</a></nav>
  <main>
    <article>
      <h1>Modern Web Erişilebilirliği Rehberi</h1>
      <p>Dijital erişilebilirlik, tüm kullanıcıların web içeriklerine eşit ve bağımsız biçimde ulaşabilmesini sağlar. Ekran okuyucu uyumluluğu, semantik HTML etiketleri ve klavye navigasyonu modern tarayıcı mühendisliğinin temel yapı taşlarıdır.</p>
      <h2>Semantik Yapı ve Kontrast</h2>
      <p>Başlık hiyerarşisinin doğru kurulması ve yüksek renk kontrastı oranları hem düşük görme düzeyine sahip kullanıcılar hem de okuma konforu arayan herkes için kritik önem taşır.</p>
      <ul>
        <li>Klavye ile tam odak yönetimi</li>
        <li>ARIA canlı bölge bildirimleri</li>
      </ul>
    </article>
  </main>
  <aside class="sidebar-ads">Reklam alanı</aside>
</body>
</html>`;

  const doc = new DOMParser().parseFromString(sampleHtml, "text/html");
  const parsed = new Defuddle(doc, {
    url: "https://ornek.com/erisilebilirlik-rehberi",
    separateMarkdown: true,
    useAsync: false,
  }).parse();

  assert(parsed.content.length > 100, "Defuddle extracted clean article HTML");
  assert(
    (parsed.contentMarkdown ?? "").includes("Semantik Yapı ve Kontrast"),
    "Defuddle generated clean Markdown",
  );
  assertEquals(parsed.author, "Vedat Güldü", "Defuddle extracted author meta");
}

function testTiptapSchemaCompatibility(): void {
  const doc = buildTiptapDocumentFromClip(
    {
      url: "https://ornek.com/makale",
      title: "Test Başlığı",
      author: "Yazar",
      site: "Örnek Site",
      published: "2026-12-08",
      contentHtml:
        '<h2>Alt Başlık</h2><p>Merhaba <strong>kalın</strong> ve <code>kod</code> ile <a href="https://ornek.com/ek">bağlantı</a>.</p><ul><li>Birinci madde</li></ul><pre><code>const x = 1;</code></pre>',
      contentMarkdown: "## Alt Başlık",
    },
    true,
  );

  assertEquals(doc.type, "doc", "Root node is doc");
  assert(Array.isArray(doc.content) && doc.content.length >= 5, "Blocks created");
  assertEquals(doc.content![0].type, "blockquote", "Metadata blockquote prepended");
  assertEquals(doc.content![1].type, "horizontalRule", "Divider after metadata");

  const serialized = JSON.stringify(doc);
  assert(
    !serialized.includes('"type":"link"'),
    "Must not emit unsupported link mark into Notes TipTap schema",
  );
  assert(
    serialized.includes("https://ornek.com/ek"),
    "Preserves external link URL inline",
  );

  const md = buildMarkdownWithFrontmatter({
    url: "https://ornek.com/makale",
    title: "Test Başlığı",
    author: "Yazar",
    contentHtml: "<p>İçerik</p>",
    contentMarkdown: "İçerik metni",
  });
  assert(md.includes('source: "https://ornek.com/makale"'), "YAML frontmatter includes source");
  assert(md.includes("# Test Başlığı"), "Markdown heading included");
}

function testReaderHtmlSanitizationAndCsp(): void {
  const dirty =
    '<p onclick="alert(1)">Güvenli metin</p><script>evil()</script><iframe src="https://evil.test"></iframe><a href="javascript:alert(2)">Kötü</a>';
  const clean = sanitizeReaderHtml(dirty);
  assert(!clean.includes("<script"), "Script tag removed");
  assert(!clean.includes("<iframe"), "Iframe tag removed");
  assert(!clean.includes("onclick"), "Inline event handler removed");
  assert(!clean.includes("javascript:"), "javascript: URI removed");
  assert(clean.includes("Güvenli metin"), "Legitimate article content preserved");

  const srcDoc = buildSandboxedReaderSrcDoc(
    {
      url: "https://ornek.com/a",
      title: "Güvenli Makale",
      contentHtml: dirty,
      contentMarkdown: "Güvenli metin",
      readingMinutes: 2,
      wordCount: 350,
    },
    { theme: "sepia", fontFamily: "serif", fontSize: 20, lineHeight: 180 },
  );
  assert(
    srcDoc.includes("Content-Security-Policy") &&
      srcDoc.includes("default-src 'none'"),
    "Strict script-blocking CSP present in sandboxed reader document",
  );
}

export async function runAllTests(): Promise<void> {
  const tests: TestCase[] = [
    { name: "Official MIT Defuddle v0.19.13 HTML & Markdown extraction", fn: testOfficialDefuddleExtraction },
    { name: "TipTap Notes ProseMirror JSON schema conversion & frontmatter", fn: testTiptapSchemaCompatibility },
    { name: "Reader Mode XSS sanitization and strict CSP srcdoc", fn: testReaderHtmlSanitizationAndCsp },
  ];

  const { runTests } = await import("../../../test/utils/test_harness.ts");
  await runTests("readerClipper.test.ts", tests);
}
