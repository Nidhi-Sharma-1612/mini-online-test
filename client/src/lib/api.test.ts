import { describe, expect, it } from 'vitest';
import { mockFetch } from '../test/utils';
import { ApiError, api } from './api';

describe('api client', () => {
  it('sends JSON with same-origin credentials and returns the body', async () => {
    const spy = mockFetch(() => ({ status: 200, body: { ok: true } }));
    await expect(api.post('/things', { a: 1 })).resolves.toEqual({ ok: true });

    const [url, init] = spy.mock.calls[0]!;
    expect(url).toBe('/api/things');
    expect(init).toMatchObject({ method: 'POST', credentials: 'same-origin', body: '{"a":1}' });
  });

  it('turns the server error shape into an ApiError', async () => {
    mockFetch(() => ({
      status: 409,
      body: { error: { code: 'ALREADY_SUBMITTED', message: 'Already submitted' } },
    }));
    const err = await api.post('/x').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({
      status: 409,
      code: 'ALREADY_SUBMITTED',
      message: 'Already submitted',
    });
  });

  it('reports network failures clearly', async () => {
    mockFetch(() => {
      throw new TypeError('Failed to fetch');
    });
    await expect(api.get('/x')).rejects.toMatchObject({ status: 0, code: 'NETWORK' });
  });

  it('handles 204 No Content', async () => {
    mockFetch(() => ({ status: 204 }));
    await expect(api.delete('/x')).resolves.toBeUndefined();
  });
});
