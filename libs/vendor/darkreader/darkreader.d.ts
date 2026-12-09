export interface Theme {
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

export interface DynamicThemeFix {
  invert: string[];
  css: string;
  ignoreInlineStyle: string[];
  ignoreImageAnalysis: string[];
  disableStyleSheetsProxy?: boolean;
  ignoreCSSUrl?: string[];
}

export function enable(
  theme?: Partial<Theme>,
  fixes?: Partial<DynamicThemeFix>,
): void;
export function disable(): void;
export function auto(
  theme: Partial<Theme> | false,
  fixes?: Partial<DynamicThemeFix>,
): void;
export function isEnabled(): boolean;
export function setFetchMethod(
  fetchFn: (url: string) => Promise<Response>,
): void;
export function exportGeneratedCSS(): Promise<string>;
