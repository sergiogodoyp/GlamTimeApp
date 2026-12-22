import { describe, expect, it } from 'vitest';
import { hashPassword, randomToken, verifyPassword } from './auth';

describe('contraseñas', () => {
  it('verifica la contraseña correcta y rechaza otra', () => {
    const h = hashPassword('Clave2026!');
    expect(verifyPassword('Clave2026!', h)).toBe(true);
    expect(verifyPassword('clave2026!', h)).toBe(false);
  });
  it('cada hash lleva su propia sal y nunca contiene la contraseña', () => {
    const a = hashPassword('Clave2026!'), b = hashPassword('Clave2026!');
    expect(a).not.toBe(b);
    expect(a).not.toContain('Clave2026');
    expect(a.startsWith('s1$')).toBe(true);
  });
  it('un hash mal formado no verifica ni lanza error', () => {
    expect(() => verifyPassword('x', 'basura')).not.toThrow();
  });
});

describe('tokens', () => {
  it('son largos, únicos y seguros para URL', () => {
    const t = new Set(Array.from({ length: 50 }, () => randomToken()));
    expect(t.size).toBe(50);
    for (const x of t) expect(x).toMatch(/^[A-Za-z0-9_-]{20,}$/);
  });
});
