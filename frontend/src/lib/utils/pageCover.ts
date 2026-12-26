export const MAX_COVER_LENGTH = 512;

export type CoverPresetKey =
  | 'preset:midnight'
  | 'preset:ocean'
  | 'preset:dusk'
  | 'preset:mist'
  | 'preset:forest'
  | 'preset:sunset';

export interface CoverPreset {
  key: CoverPresetKey;
  label: string;
  cssClass: string;
}

export const COVER_PRESETS: readonly CoverPreset[] = [
  { key: 'preset:midnight', label: 'Midnight', cssClass: 'sn-cover-midnight' },
  { key: 'preset:ocean', label: 'Ocean', cssClass: 'sn-cover-ocean' },
  { key: 'preset:dusk', label: 'Dusk', cssClass: 'sn-cover-dusk' },
  { key: 'preset:mist', label: 'Mist', cssClass: 'sn-cover-mist' },
  { key: 'preset:forest', label: 'Forest', cssClass: 'sn-cover-forest' },
  { key: 'preset:sunset', label: 'Sunset', cssClass: 'sn-cover-sunset' },
] as const;

const COVER_PRESET_MAP = new Map<string, CoverPreset>(
  COVER_PRESETS.map((preset) => [preset.key, preset]),
);

const WHITESPACE_OR_CONTROL_RE = /[\s\u0000-\u001F\u007F]/;

export type CoverUrlValidationResult =
  | { valid: true; url: string }
  | { valid: false; error: string };

export type ClassifiedCover =
  | { kind: 'none' }
  | { kind: 'preset'; preset: CoverPreset }
  | { kind: 'url'; url: string }
  | { kind: 'invalid' };

/**
 * Returns true when value matches one of the 6 exact case-sensitive backend preset keys.
 */
export function isCoverPreset(value: string | null | undefined): value is CoverPresetKey {
  if (typeof value !== 'string') return false;
  return COVER_PRESET_MAP.has(value);
}

/**
 * Looks up preset metadata by exact case-sensitive key.
 */
export function getCoverPreset(value: string | null | undefined): CoverPreset | null {
  if (typeof value !== 'string') return null;
  return COVER_PRESET_MAP.get(value) ?? null;
}

/**
 * Validates a user-supplied cover image URL client-side before previewing.
 * Allows only http:// or https:// URLs with a non-blank hostname, <= 512 chars,
 * and no embedded whitespace or ASCII control characters.
 */
export function validateCoverUrl(raw: string): CoverUrlValidationResult {
  const trimmed = raw.trim();

  if (!trimmed) {
    return { valid: false, error: 'Enter an image URL starting with http:// or https://.' };
  }

  if (trimmed.length > MAX_COVER_LENGTH) {
    return { valid: false, error: `Cover URL must be ${MAX_COVER_LENGTH} characters or fewer.` };
  }

  if (WHITESPACE_OR_CONTROL_RE.test(trimmed)) {
    return { valid: false, error: 'Cover URL must not contain spaces or control characters.' };
  }

  if (!/^https?:\/\/[^/?#]/i.test(trimmed)) {
    return { valid: false, error: 'Enter a valid http:// or https:// image URL with a hostname.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'Enter a valid http:// or https:// image URL.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, error: 'Only http:// and https:// image URLs are allowed.' };
  }

  if (!parsed.hostname.trim()) {
    return { valid: false, error: 'Cover URL must include a valid hostname.' };
  }

  return { valid: true, url: trimmed };
}

/**
 * Classifies a stored page cover string into none, known preset, valid URL, or invalid.
 */
export function classifyCover(cover: string | null | undefined): ClassifiedCover {
  if (cover === null || cover === undefined || cover.trim() === '') {
    return { kind: 'none' };
  }

  const preset = getCoverPreset(cover);
  if (preset) {
    return { kind: 'preset', preset };
  }

  const urlCheck = validateCoverUrl(cover);
  if (urlCheck.valid) {
    return { kind: 'url', url: urlCheck.url };
  }

  return { kind: 'invalid' };
}
