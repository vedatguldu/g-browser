// SPDX-License-Identifier: MPL-2.0
// Typed ESM facade over official MIT-licensed defuddle v0.19.13 (full bundle with Markdown + extractors).

import type {
  DefuddleMetadata,
  DefuddleOptions,
  DefuddleResponse,
} from "./types.d.ts";
import * as defuddlePkg from "./defuddle.full.js";

export type { DefuddleMetadata, DefuddleOptions, DefuddleResponse };

export interface DefuddleInstance {
  parse(): DefuddleResponse;
  parseAsync(): Promise<DefuddleResponse>;
}

export type DefuddleConstructor = new (
  doc: Document,
  options?: DefuddleOptions,
) => DefuddleInstance;

function resolveDefuddleConstructor(): DefuddleConstructor {
  const mod = defuddlePkg as unknown as {
    default?: DefuddleConstructor | { default?: DefuddleConstructor };
    Defuddle?: DefuddleConstructor;
  };
  if (typeof mod === "function") {
    return mod as unknown as DefuddleConstructor;
  }
  if (typeof mod.default === "function") {
    return mod.default;
  }
  if (mod.default && typeof mod.default.default === "function") {
    return mod.default.default;
  }
  if (typeof mod.Defuddle === "function") {
    return mod.Defuddle;
  }
  const globalCtor = (globalThis as unknown as {
    Defuddle?: DefuddleConstructor;
  }).Defuddle;
  if (typeof globalCtor === "function") {
    return globalCtor;
  }
  throw new Error("[G-Browser Defuddle] Failed to resolve Defuddle constructor");
}

export const Defuddle: DefuddleConstructor = resolveDefuddleConstructor();
export default Defuddle;
