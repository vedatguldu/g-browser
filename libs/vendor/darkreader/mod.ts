// SPDX-License-Identifier: MPL-2.0
// Typed ESM facade over official MIT-licensed darkreader v4.9.135.

export { DARKREADER_UMD_SHA256, DARKREADER_UMD_SOURCE } from "./umd-source.ts";

export interface DarkReaderTheme {
  mode: 0 | 1;
  brightness: number;
  contrast: number;
  grayscale: number;
  sepia: number;
  useFont?: boolean;
  fontFamily?: string;
  textStroke?: number;
  darkSchemeBackgroundColor?: string;
  darkSchemeTextColor?: string;
  lightSchemeBackgroundColor?: string;
  lightSchemeTextColor?: string;
  scrollbarColor?: string;
  selectionColor?: string;
  styleSystemControls?: boolean;
}

export interface DarkReaderDynamicThemeFix {
  invert: string[];
  css: string;
  ignoreInlineStyle: string[];
  ignoreImageAnalysis: string[];
  disableStyleSheetsProxy?: boolean;
  ignoreCSSUrl?: string[];
}

export interface DarkReaderApi {
  enable(
    theme?: Partial<DarkReaderTheme>,
    fixes?: Partial<DarkReaderDynamicThemeFix>,
  ): void;
  disable(): void;
  auto(
    theme: Partial<DarkReaderTheme> | false,
    fixes?: Partial<DarkReaderDynamicThemeFix>,
  ): void;
  isEnabled(): boolean;
  setFetchMethod(fetchFn: (url: string) => Promise<Response>): void;
  exportGeneratedCSS(): Promise<string>;
}

let cachedModule: Promise<DarkReaderApi> | null = null;

export function loadDarkReaderModule(): Promise<DarkReaderApi> {
  if (!cachedModule) {
    // @ts-types="./darkreader.d.ts"
    cachedModule = import("./darkreader.mjs");
  }
  return cachedModule;
}
