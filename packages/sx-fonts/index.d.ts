export interface FontClass { slug: string; weight: number; italic: boolean; cls: string }
export interface FamilySummary { slug: string; name: string; category: string; license: string; author?: string; weights: number[]; styles: string[]; subsets: string[]; classes: string[] }
export function configure(o: { cdn?: string }): { cdn: string };
export function parseClass(cls: string): FontClass | null;
export function classFor(slug: string, weight?: number, italic?: boolean): string;
export function cssUrl(classes: string | string[]): string;
export function search(q?: string, o?: { cat?: string; lang?: string; page?: number }): Promise<{ total: number; items: FamilySummary[] }>;
export function family(slug: string): Promise<FamilySummary & { version?: string; copyright?: string }>;
export function start(): void;
declare const S: { configure: typeof configure; parseClass: typeof parseClass; classFor: typeof classFor; cssUrl: typeof cssUrl; search: typeof search; family: typeof family; start: typeof start };
export default S;
