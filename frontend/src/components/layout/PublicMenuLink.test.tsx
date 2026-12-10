import { describe, expect, it, vi } from 'vitest';

import { copyTextToClipboard } from './PublicMenuLink';

describe('copyTextToClipboard', () => {
  it('uses Clipboard API when available', async () => { const writeText = vi.fn().mockResolvedValue(undefined); vi.stubGlobal('navigator', { clipboard: { writeText } }); await copyTextToClipboard('https://app.example/cardapio/minha-loja'); expect(writeText).toHaveBeenCalledWith('https://app.example/cardapio/minha-loja'); vi.unstubAllGlobals(); });
  it('propagates clipboard permission errors', async () => { const writeText = vi.fn().mockRejectedValue(new Error('denied')); vi.stubGlobal('navigator', { clipboard: { writeText } }); await expect(copyTextToClipboard('https://x')).rejects.toThrow('denied'); vi.unstubAllGlobals(); });
});
