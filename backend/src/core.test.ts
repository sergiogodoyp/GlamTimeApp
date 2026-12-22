import { describe, expect, it } from 'vitest';
import {
  addDays, bad, dow, hhmm, isDate, isoLocal, limaMs, normEmail, normName, normPhone, parseJson, parseLimaLocal, toLima, validEmail, validPassword,
  validPersonName, validateSpans,
} from './core';

describe('hora de Lima', () => {
  it('convierte fecha y minutos a epoch y de vuelta', () => {
    const ms = limaMs('2026-12-15', 10 * 60 + 30);
    expect(ms).toBe(Date.UTC(2026, 11, 15, 15, 30)); // Lima es UTC-5
    expect(toLima(ms)).toEqual({ date: '2026-12-15', minutes: 630, seconds: 0 });
  });
  it('cruza la medianoche correctamente', () => {
    expect(toLima(Date.UTC(2026, 0, 1, 3, 0)).date).toBe('2025-12-31'); // 22:00 del día anterior en Lima
  });
  it('parseLimaLocal acepta hora local sin zona y con zona', () => {
    expect(parseLimaLocal('2026-12-15T10:00:00')).toBe(limaMs('2026-12-15', 600));
    expect(parseLimaLocal('2026-12-15T15:00:00Z')).toBe(limaMs('2026-12-15', 600));
    expect(() => parseLimaLocal('15/12/2026')).toThrow();
  });
  it('isoLocal es el inverso de parseLimaLocal', () => {
    expect(isoLocal(parseLimaLocal('2026-12-15T10:05:09'))).toBe('2026-12-15T10:05:09');
  });
});

describe('fechas', () => {
  it('isDate rechaza fechas imposibles y formatos incorrectos', () => {
    expect(isDate('2026-02-28')).toBe(true);
    expect(isDate('2026-02-30')).toBe(false);
    expect(isDate('2026-13-01')).toBe(false);
    expect(isDate('2026-2-3')).toBe(false);
    expect(isDate(20260228)).toBe(false);
  });
  it('addDays maneja cambio de mes y de año', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29'); // bisiesto
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
  it('dow devuelve 0 para domingo', () => {
    expect(dow('2026-12-13')).toBe(0);
    expect(dow('2026-12-14')).toBe(1);
  });
  it('hhmm da formato de dos dígitos', () => {
    expect(hhmm(0)).toBe('00:00');
    expect(hhmm(545)).toBe('09:05');
    expect(hhmm(1440)).toBe('24:00');
  });
});

describe('validadores', () => {
  it('correo', () => {
    expect(normEmail('  Ana@Dominio.COM ')).toBe('ana@dominio.com');
    expect(normEmail(42)).toBe('');
    for (const ok of ['ana@dominio.com', 'a.b-c@sub.dominio.pe']) expect(validEmail(ok)).toBe(true);
    for (const no of ['', 'ana', 'ana@', 'ana@dominio', 'a..b@dominio.com', '.ana@dominio.com', 'ana.@dominio.com', 'a b@dominio.com', 'a@b.c']) expect(validEmail(no)).toBe(false);
    expect(validEmail('a'.repeat(250) + '@d.com')).toBe(false); // más de 254 caracteres
  });
  it('celular peruano de 9 dígitos que empieza con 9', () => {
    expect(normPhone('987654321')).toBe('987654321');
    expect(normPhone('+51 987 654 321')).toBe('987654321');
    for (const no of ['87654321', '887654321', '9876543210', 'abcdefghi', null, 987654321]) expect(normPhone(no)).toBeNull();
  });
  it('contraseña entre 8 y 64 caracteres', () => {
    expect(validPassword('1234567')).toBe(false);
    expect(validPassword('12345678')).toBe(true);
    expect(validPassword('x'.repeat(64))).toBe(true);
    expect(validPassword('x'.repeat(65))).toBe(false);
    expect(validPassword(12345678)).toBe(false);
  });
  it('nombre de persona', () => {
    expect(validPersonName('  María   José ')).toBe('María José');
    expect(validPersonName("O'Brien-Núñez")).toBe("O'Brien-Núñez");
    for (const no of ['A', 'Ana123', 'Ana_', '', null, 'x'.repeat(101)]) expect(validPersonName(no)).toBeNull();
  });
  it('normName ignora mayúsculas, tildes y espacios, pero distingue la ñ (RN-20)', () => {
    expect(normName('  JOSÉ   Pérez ')).toBe(normName('jose perez'));
    expect(normName('Muñoz')).not.toBe(normName('Munoz'));
    expect(normName('Muñoz')).toBe('muñoz');
  });
});

describe('validateSpans', () => {
  it('ordena y acepta tramos válidos', () => {
    expect(validateSpans([[780, 1080], [540, 720]])).toEqual([[540, 720], [780, 1080]]);
    expect(validateSpans([])).toEqual([]);
  });
  const code = (v: unknown) => { try { validateSpans(v); } catch (e) { return (e as { code: string }).code; } return 'OK'; };
  it('rechaza lo que no sea múltiplo de 30, invertido, superpuesto o fuera del día', () => {
    expect(code('x')).toBe('INVALID_SPANS');
    expect(code([[545, 600]])).toBe('INVALID_SPANS');
    expect(code([[600, 600]])).toBe('INVALID_SPANS');
    expect(code([[660, 600]])).toBe('INVALID_SPANS');
    expect(code([[540, 660], [630, 720]])).toBe('INVALID_SPANS');
    expect(code([[-30, 60]])).toBe('INVALID_SPANS');
    expect(code([[0, 1470]])).toBe('INVALID_SPANS');
    expect(code([[0, 1440]])).toBe('OK');
    expect(code([[1.5, 30]])).toBe('INVALID_SPANS');
  });
  it('los tramos contiguos no se consideran superpuestos', () => {
    expect(code([[540, 600], [600, 660]])).toBe('OK');
  });
});

describe('utilidades', () => {
  it('parseJson devuelve el valor por defecto ante texto inválido o vacío', () => {
    expect(parseJson('{"a":1}', null)).toEqual({ a: 1 });
    expect(parseJson('{roto', 'x')).toBe('x');
    expect(parseJson(null, 5)).toBe(5);
  });
  it('bad crea un error 400 con código y datos extra', () => {
    const e = bad('VALIDATION', 'Revisa', { fields: { name: 'x' } });
    expect([e.status, e.code, e.extra]).toEqual([400, 'VALIDATION', { fields: { name: 'x' } }]);
  });
});
