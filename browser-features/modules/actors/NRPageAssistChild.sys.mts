/* -*- indent-tabs-mode: nil; js-indent-level: 2 -*-
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

import {
  DARKREADER_UMD_SOURCE,
  type DarkReaderApi,
} from "../../../../libs/vendor/darkreader/mod.ts";
import { DEFUDDLE_UMD_SOURCE } from "../../../../libs/vendor/defuddle/umd-source.ts";
import type { DefuddleResponse } from "../../../../libs/vendor/defuddle/mod.ts";
import type { DarkReaderSettingsSnapshot } from "./NRPageAssistParent.sys.mts";

function isHostDisabledInChild(
  hostname: string,
  disabledSites: string[],
): boolean {
  const clean = hostname.trim().toLowerCase();
  if (!clean) return false;
  return disabledSites.some(
    (entry) => clean === entry || clean.endsWith(`.${entry}`),
  );
}

export interface ExtractedArticlePayload {
  ok: boolean;
  error?: string;
  url: string;
  title: string;
  author: string;
  site: string;
  domain: string;
  published: string;
  description: string;
  wordCount: number;
  contentHtml: string;
  contentMarkdown: string;
}

export class NRPageAssistChild extends JSWindowActorChild {
  // deno-lint-ignore no-explicit-any
  private darkReaderSandbox: any = null;
  private darkReaderLoaded = false;

  handleEvent(event: Event): void {
    if (
      event.type === "DOMContentLoaded" ||
      event.type === "pageshow"
    ) {
      this.syncDarkReaderFromParent().catch(() => {});
    }
  }

  async receiveMessage(message: {
    name: string;
    data?: unknown;
  }): Promise<unknown> {
    switch (message.name) {
      case "PageAssist:ApplyDarkReader": {
        const snapshot = message.data as DarkReaderSettingsSnapshot | undefined;
        if (snapshot) {
          this.applyDarkReaderSettings(snapshot);
        } else {
          await this.syncDarkReaderFromParent();
        }
        return { ok: true };
      }
      case "PageAssist:ExtractArticle": {
        return await this.extractArticleWithDefuddle();
      }
      case "PageAssist:CollectDomMedia": {
        return this.collectDomMediaUrls();
      }
      default:
        return null;
    }
  }

  didDestroy(): void {
    this.teardownDarkReaderSandbox();
  }

  private async syncDarkReaderFromParent(): Promise<void> {
    const win = this.contentWindow;
    if (!win || !win.location || !/^https?:$/i.test(win.location.protocol)) {
      return;
    }
    const snapshot = (await this.sendQuery(
      "PageAssist:GetDarkReaderSettings",
    )) as DarkReaderSettingsSnapshot | null;
    if (!snapshot) return;
    this.applyDarkReaderSettings(snapshot);
  }

  private ensureDarkReaderApi(): DarkReaderApi | null {
    const win = this.contentWindow;
    if (!win || !win.document) return null;

    if (!this.darkReaderSandbox) {
      this.darkReaderSandbox = Cu.Sandbox([win], {
        sandboxName: "G-Browser Smart Dark Mode (DarkReader v4.9.135)",
        sandboxPrototype: win,
        sameZoneAs: win,
        wantXrays: true,
        wantGlobalProperties: ["fetch", "URL", "DOMParser"],
      });
    }

    if (!this.darkReaderLoaded) {
      Cu.evalInSandbox(
        DARKREADER_UMD_SOURCE,
        this.darkReaderSandbox,
        "latest",
        "resource://noraneko/vendor/darkreader.js",
        1,
      );
      const api = this.darkReaderSandbox.DarkReader as DarkReaderApi | undefined;
      if (api?.setFetchMethod) {
        const proxyFetch = async (url: string): Promise<Response> => {
          try {
            const res = await win.fetch(url, { credentials: "omit" });
            if (res.ok) return res;
          } catch {
            // Fall back to parent CORS-free stylesheet fetch
          }
          const parentRes = (await this.sendQuery("PageAssist:FetchCss", {
            url,
          })) as { ok?: boolean; text?: string } | null;
          const body = parentRes?.ok ? parentRes.text ?? "" : "";
          return new win.Response(body, {
            status: parentRes?.ok ? 200 : 404,
            headers: { "Content-Type": "text/css; charset=utf-8" },
          });
        };
        api.setFetchMethod(
          Cu.exportFunction(proxyFetch, this.darkReaderSandbox),
        );
      }
      this.darkReaderLoaded = true;
    }

    return (this.darkReaderSandbox.DarkReader as DarkReaderApi) ?? null;
  }

  private applyDarkReaderSettings(snapshot: DarkReaderSettingsSnapshot): void {
    const win = this.contentWindow;
    if (!win || !win.location || !/^https?:$/i.test(win.location.protocol)) {
      return;
    }

    const hostDisabled = isHostDisabledInChild(
      win.location.hostname || "",
      snapshot.disabledSites || [],
    );
    const shouldActivate =
      (snapshot.enabled || snapshot.followSystem) && !hostDisabled;

    if (!shouldActivate) {
      if (this.darkReaderLoaded && this.darkReaderSandbox?.DarkReader) {
        try {
          this.darkReaderSandbox.DarkReader.auto(false);
          this.darkReaderSandbox.DarkReader.disable();
        } catch {
          // Ignore teardown errors on unloaded documents
        }
      }
      return;
    }

    const api = this.ensureDarkReaderApi();
    if (!api) return;

    try {
      if (snapshot.followSystem && !snapshot.enabled) {
        api.auto(snapshot.theme);
      } else {
        api.auto(false);
        api.enable(snapshot.theme);
      }
    } catch (err) {
      console.warn("[G-Browser DarkReader] Failed to apply theme:", err);
    }
  }

  private teardownDarkReaderSandbox(): void {
    if (!this.darkReaderSandbox) return;
    try {
      if (this.darkReaderLoaded && this.darkReaderSandbox.DarkReader) {
        this.darkReaderSandbox.DarkReader.auto(false);
        this.darkReaderSandbox.DarkReader.disable();
      }
    } catch {
      // Document may already be torn down
    }
    try {
      Cu.nukeSandbox(this.darkReaderSandbox);
    } catch {
      // Ignore already-nuked sandboxes
    }
    this.darkReaderSandbox = null;
    this.darkReaderLoaded = false;
  }

  private async extractArticleWithDefuddle(): Promise<ExtractedArticlePayload> {
    const win = this.contentWindow;
    const doc = this.document;
    if (!win || !doc || !doc.documentElement) {
      return {
        ok: false,
        error: "Sayfa içeriğine erişilemedi.",
        url: "",
        title: "",
        author: "",
        site: "",
        domain: "",
        published: "",
        description: "",
        wordCount: 0,
        contentHtml: "",
        contentMarkdown: "",
      };
    }

    // Evaluate official MIT Defuddle v0.19.13 inside a disposable Xray sandbox
    // on a cloned Document so live page DOM is never mutated!
    // deno-lint-ignore no-explicit-any
    let sandbox: any = null;
    try {
      sandbox = Cu.Sandbox([win], {
        sandboxName: "G-Browser Reader & Web Clipper (Defuddle v0.19.13)",
        sandboxPrototype: win,
        sameZoneAs: win,
        wantXrays: true,
        wantGlobalProperties: ["URL", "DOMParser", "fetch"],
      });
      Cu.evalInSandbox(
        DEFUDDLE_UMD_SOURCE,
        sandbox,
        "latest",
        "resource://noraneko/vendor/defuddle.full.js",
        1,
      );

      const DefuddleCtor = sandbox.Defuddle;
      if (typeof DefuddleCtor !== "function") {
        throw new Error("Defuddle motoru başlatılamadı.");
      }

      const clonedDoc = doc.cloneNode(true) as Document;
      const url = win.location?.href ?? "";
      const instance = new DefuddleCtor(clonedDoc, {
        url,
        separateMarkdown: true,
        useAsync: false,
      });
      const parsed: DefuddleResponse =
        typeof instance.parseAsync === "function"
          ? await instance.parseAsync()
          : instance.parse();

      const contentHtml = String(parsed.content ?? "").trim();
      const contentMarkdown = String(parsed.contentMarkdown ?? "").trim();
      const title =
        String(parsed.title || doc.title || win.location?.hostname || "").trim();

      if (!contentHtml && !contentMarkdown) {
        return {
          ok: false,
          error: "Bu sayfada okunabilir makale metni bulunamadı.",
          url,
          title,
          author: "",
          site: "",
          domain: win.location?.hostname ?? "",
          published: "",
          description: "",
          wordCount: 0,
          contentHtml: "",
          contentMarkdown: "",
        };
      }

      return {
        ok: true,
        url,
        title,
        author: String(parsed.author ?? "").trim(),
        site: String(parsed.site ?? "").trim(),
        domain: String(parsed.domain || win.location?.hostname || "").trim(),
        published: String(parsed.published ?? "").trim(),
        description: String(parsed.description ?? "").trim(),
        wordCount: Number(parsed.wordCount ?? 0) || 0,
        contentHtml,
        contentMarkdown,
      };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : String(err),
        url: win.location?.href ?? "",
        title: doc.title ?? "",
        author: "",
        site: "",
        domain: win.location?.hostname ?? "",
        published: "",
        description: "",
        wordCount: 0,
        contentHtml: "",
        contentMarkdown: "",
      };
    } finally {
      if (sandbox) {
        try {
          Cu.nukeSandbox(sandbox);
        } catch {
          // Ignore
        }
      }
    }
  }

  private collectDomMediaUrls(): string[] {
    const win = this.contentWindow;
    const doc = this.document;
    if (!win || !doc) return [];
    const found = new Set<string>();

    const addUrl = (raw: string | null | undefined) => {
      if (!raw) return;
      const trimmed = raw.trim();
      if (!trimmed || trimmed.startsWith("blob:") || trimmed.startsWith("data:")) {
        return;
      }
      try {
        const abs = new win.URL(trimmed, win.location.href).toString();
        if (/^https?:\/\//i.test(abs)) {
          found.add(abs);
        }
      } catch {
        // Ignore malformed URLs
      }
    };

    const mediaEls = doc.querySelectorAll<HTMLMediaElement>("video, audio");
    for (const el of mediaEls) {
      addUrl(el.currentSrc);
      addUrl(el.getAttribute("src"));
      for (const source of el.querySelectorAll("source")) {
        addUrl(source.getAttribute("src"));
      }
    }
    return Array.from(found);
  }
}
