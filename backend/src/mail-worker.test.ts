import { describe, expect, it } from 'vitest';
import { MAX_ATTEMPTS, backoffMs, describeError } from './mail-worker';

describe('trabajador de correos', () => {
  it('la espera entre reintentos crece con cada fallo', () => {
    expect(backoffMs(1)).toBe(30_000);
    expect(backoffMs(2)).toBe(60_000);
    expect(backoffMs(2)).toBeGreaterThan(backoffMs(1));
  });
  it('describeError usa el código cuando el error no trae mensaje', () => {
    const e = Object.assign(new Error(''), { code: 'ECONNREFUSED' });
    expect(describeError(e)).toBe('ECONNREFUSED');
    expect(describeError(new Error('boom'))).toBe('boom');
    expect(describeError('texto')).toBe('texto');
  });
  it('se rinde tras 3 intentos (RNF-06)', () => {
    expect(MAX_ATTEMPTS).toBe(3);
  });
});
