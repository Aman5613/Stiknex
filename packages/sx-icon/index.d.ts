export interface IconOptions { size?: number | string; color?: string; stroke?: number; bg?: string }
export interface TransformOptions { size?: number | string; color?: string; strokeWidth?: number | string }
export interface SearchOptions { set?: string; style?: 'mono' | 'color'; page?: number; limit?: number; mode?: 'keyword' | 'semantic' | 'hybrid' }
export interface SearchItem { id: string; set: string; name: string; style: 'mono' | 'color'; class: string; svg: string; tags: string[]; category: string | null }
export interface SearchResult { q: string; total: number; page: number; limit: number; items: SearchItem[] }

export function configure(o: { cdn?: string; sets?: string[] }): { cdn: string; sets: string[] };
export function svgUrl(id: string, o?: IconOptions): string;
export function pngUrl(id: string, o?: IconOptions): string;
export function cssUrl(ids: string | string[]): string;
export function fetchSvg(id: string): Promise<string>;
export function getSvg(id: string, o?: TransformOptions): Promise<string>;
export function transform(svg: string, o?: TransformOptions): string;
export function peek(id: string): string;
export function search(q: string, o?: SearchOptions): Promise<SearchResult>;
export function sets(): Promise<{ sets: unknown[] }>;
export function scan(node?: Element): void;
declare const Stiknex: { configure: typeof configure; svgUrl: typeof svgUrl; pngUrl: typeof pngUrl; cssUrl: typeof cssUrl; fetchSvg: typeof fetchSvg; getSvg: typeof getSvg; transform: typeof transform; peek: typeof peek; search: typeof search; sets: typeof sets; scan: typeof scan };
export default Stiknex;
