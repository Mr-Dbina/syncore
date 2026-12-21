import { SELF } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';


describe('GET /health', () => {
  it('returns the standard success envelope', async () => {
    const response = await SELF.fetch('https://example.com/health');
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({
      success: true,
      data: { status: 'ok', version: '0.1.0' },
      error: null,
    });
  });
});
