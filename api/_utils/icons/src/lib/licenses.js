// Licence policy. Only sets whose Iconify licence is in an allowed class get ingested.
export const PERMISSIVE = new Set(['MIT', 'ISC', 'APACHE-2.0', 'CC0-1.0', '0BSD', 'BSD-2-CLAUSE', 'BSD-3-CLAUSE', 'UNLICENSE', 'ZLIB']);
export const ATTRIBUTION = new Set(['CC-BY-4.0', 'CC-BY-3.0', 'CC-BY-2.5', 'CC-BY-2.0', 'OFL-1.1']);

// Opt-in only (INGEST_LICENSES=permissive,attribution,sharealike): copyleft licences - credit + same licence must stay visible.
export const SHAREALIKE = new Set(['CC-BY-SA-4.0', 'CC-BY-SA-3.0', 'CC-BY-SA-2.5', 'MPL-2.0']);

// Brand/logo sets: copyright is open, but the logos themselves are trademarks.
export const BRAND_SETS = new Set(['simple-icons', 'gilbarbara-logos', 'logos', 'devicon', 'devicon-plain', 'fa-brands', 'fa6-brands', 'fa7-brands', 'cib', 'skill-icons', 'vscode-icons', 'file-icons']);

export function licenseClass(spdx = '') {
  const s = String(spdx).trim().toUpperCase().replace(/\s+/g, '-');
  if (PERMISSIVE.has(s)) return 'permissive';
  if (ATTRIBUTION.has(s)) return 'attribution';
  if (SHAREALIKE.has(s)) return 'sharealike';
  return 'blocked'; // NC / GPL / unknown / missing -> never ingested
}

export const allowedClasses = () =>
  new Set((process.env.INGEST_LICENSES || 'permissive,attribution').split(',').map((s) => s.trim()).filter(Boolean));

export const isBrand = (prefix, info = {}) => BRAND_SETS.has(prefix) || /logo|brand/i.test(info.category || '');
