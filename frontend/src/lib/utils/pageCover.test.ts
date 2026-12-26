import { describe, expect, it } from 'vitest';
import {
  COVER_PRESETS,
  MAX_COVER_LENGTH,
  classifyCover,
  getCoverPreset,
  isCoverPreset,
  validateCoverUrl,
} from './pageCover';

describe('pageCover utilities', () => {
  it('exposes the exact 6 backend preset keys in lowercase', () => {
    expect(COVER_PRESETS.map((p) => p.key)).toEqual([
      'preset:midnight',
      'preset:ocean',
      'preset:dusk',
      'preset:mist',
      'preset:forest',
      'preset:sunset',
    ]);
    expect(COVER_PRESETS.map((p) => p.cssClass)).toEqual([
      'sn-cover-midnight',
      'sn-cover-ocean',
      'sn-cover-dusk',
      'sn-cover-mist',
      'sn-cover-forest',
      'sn-cover-sunset',
    ]);
  });

  it('recognizes valid preset keys strictly and rejects unknown or wrong-case keys', () => {
    for (const preset of COVER_PRESETS) {
      expect(isCoverPreset(preset.key)).toBe(true);
      expect(getCoverPreset(preset.key)).toEqual(preset);
    }

    expect(isCoverPreset('preset:MIDNIGHT')).toBe(false);
    expect(isCoverPreset('preset:Ocean')).toBe(false);
    expect(isCoverPreset('preset:aurora')).toBe(false);
    expect(isCoverPreset(' preset:ocean ')).toBe(false);
    expect(isCoverPreset('midnight')).toBe(false);
    expect(isCoverPreset(null)).toBe(false);
    expect(isCoverPreset(undefined)).toBe(false);
    expect(getCoverPreset('preset:unknown')).toBeNull();
  });

  it('accepts and trims valid http and https URLs', () => {
    expect(validateCoverUrl('  https://example.com/banner.jpg  ')).toEqual({
      valid: true,
      url: 'https://example.com/banner.jpg',
    });
    expect(validateCoverUrl('http://cdn.example.org/assets/cover.png?w=1200')).toEqual({
      valid: true,
      url: 'http://cdn.example.org/assets/cover.png?w=1200',
    });
  });

  it('accepts a valid URL at exactly 512 chars and rejects 513 chars', () => {
    const prefix = 'https://example.com/';
    const exact = `${prefix}${'a'.repeat(MAX_COVER_LENGTH - prefix.length)}`;
    const tooLong = `${exact}b`;

    expect(exact.length).toBe(512);
    expect(validateCoverUrl(exact)).toEqual({ valid: true, url: exact });

    const rejected = validateCoverUrl(tooLong);
    expect(rejected.valid).toBe(false);
    if (!rejected.valid) {
      expect(rejected.error).toContain('512');
    }
  });

  it('rejects empty input, unsafe schemes, missing hosts, whitespace, and control chars', () => {
    const invalidInputs = [
      '',
      '   ',
      'javascript:alert(1)',
      'JAVASCRIPT:alert(1)',
      'data:image/png;base64,iVBORw0KGgo=',
      'ftp://example.com/cover.png',
      'file:///etc/passwd',
      'https://',
      'http://',
      'https:///missing-host.png',
      '/relative/path.png',
      'example.com/banner.jpg',
      'https://example.com/my banner.jpg',
      'https://example.com/tab\tchar.jpg',
      'https://example.com/ctrl\u0007.jpg',
    ];

    for (const raw of invalidInputs) {
      const result = validateCoverUrl(raw);
      expect(result.valid, `Expected "${raw}" to be rejected`).toBe(false);
    }
  });

  it('classifies none, presets, valid URLs, and invalid stored values', () => {
    expect(classifyCover(null)).toEqual({ kind: 'none' });
    expect(classifyCover(undefined)).toEqual({ kind: 'none' });
    expect(classifyCover('')).toEqual({ kind: 'none' });
    expect(classifyCover('   ')).toEqual({ kind: 'none' });

    expect(classifyCover('preset:forest')).toEqual({
      kind: 'preset',
      preset: COVER_PRESETS[4],
    });

    expect(classifyCover('https://example.com/photo.webp')).toEqual({
      kind: 'url',
      url: 'https://example.com/photo.webp',
    });

    expect(classifyCover('preset:invalid')).toEqual({ kind: 'invalid' });
    expect(classifyCover('preset:OCEAN')).toEqual({ kind: 'invalid' });
    expect(classifyCover('javascript:alert(1)')).toEqual({ kind: 'invalid' });
    expect(classifyCover('https://example.com/has space.png')).toEqual({ kind: 'invalid' });
  });
});
