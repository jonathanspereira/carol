import { validatePublicSlugOrThrow, normalizePublicSlug } from '../dto/settings.dto';

describe('Public slug validation', () => {
  it('normalizes accents, spaces, and case', () => {
    expect(normalizePublicSlug('  Carolinas Doces & Salgados! ')).toBe('carolinas-doces-salgados');
    expect(normalizePublicSlug('Padaria São José')).toBe('padaria-sao-jose');
  });

  it('accepts valid slugs', () => {
    expect(validatePublicSlugOrThrow('carolinas-doces-e-salgados')).toBe('carolinas-doces-e-salgados');
    expect(validatePublicSlugOrThrow('loja-123')).toBe('loja-123');
  });

  it('rejects too short or reserved slugs', () => {
    expect(() => validatePublicSlugOrThrow('ab')).toThrow();
    expect(() => validatePublicSlugOrThrow('admin')).toThrow();
    expect(() => validatePublicSlugOrThrow('cardapio')).toThrow();
    expect(() => validatePublicSlugOrThrow('api')).toThrow();
  });
});
