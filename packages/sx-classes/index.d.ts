export const VERSION: string;
export interface GenerateOptions { preflight?: boolean; keyframes?: boolean; minify?: boolean; skipped?: string[] }
/** CSS for exactly these class names. Unknown / unsafe names are skipped. */
export function generate(classes: Iterable<string>, opts?: GenerateOptions): string;
/** Scan any text (HTML, JSX, Vue, PHP ...) and generate CSS for every valid class found. */
export function generateFromText(text: string, opts?: GenerateOptions): string;
export function extractCandidates(text: string): Set<string>;
export function parse(cls: string): { variants: string[]; important: boolean; base: string } | null;
/** declarations for a base class (no variants), e.g. "padding:1rem" */
export function resolve(base: string): string | null;
export function table(): Map<string, string>;
export function base(): string[];
export function variants(): string[];
export function stats(): { base: number; variants: number; total: number; colors: number };
export function safeValue(v: string): string | null;
export const PALETTES: [string, number, number][];
export const SHADES: number[];
export function cssUrl(classes: Iterable<string>, api?: string): string;
declare const _default: { generate: typeof generate; generateFromText: typeof generateFromText; cssUrl: typeof cssUrl };
export default _default;
