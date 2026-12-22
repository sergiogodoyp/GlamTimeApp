import { describe, expect, it } from 'vitest';
import { dayName, errCode, errExtra, errMsg, fieldErrors, fmtDate, fmtLong, hhmm, monthShort, parseHM, spansText, uuid } from './format';

describe('fechas y horas', () => {
  it('hhmm y parseHM son inversas', () => {
    expect(hhmm(0)).toBe('00:00');
    expect(hhmm(545)).toBe('09:05');
    expect(parseHM('09:05')).toBe(545);
    for (const m of [0, 30, 600, 1440]) expect(parseHM(hhmm(m))).toBe(m);
  });
  it('fmtDate pasa de AAAA-MM-DD a DD/MM/AAAA', () => {
    expect(fmtDate('2026-12-09')).toBe('09/12/2026');
    expect(fmtDate('')).toBe('');
  });
  it('dayName no depende de la zona horaria del navegador', () => {
    expect(dayName('2026-12-09')).toBe('miércoles');
    expect(dayName('2026-12-13')).toBe('domingo');
  });
  it('fmtLong da una fecha legible en español', () => {
    expect(fmtLong('2026-12-09')).toBe('miércoles 9 de diciembre de 2026');
    expect(fmtLong('')).toBe('');
  });
  it('monthShort abrevia el mes', () => {
    expect(monthShort('2026-01-15')).toBe('ene');
    expect(monthShort('2026-12-15')).toBe('dic');
  });
  it('spansText une los tramos con "y"', () => {
    expect(spansText([[540, 780], [840, 1080]])).toBe('09:00–13:00 y 14:00–18:00');
  });
});

describe('errores de la API', () => {
  const http = { message: 'Http failure', error: { code: 'VALIDATION', message: 'Revisa los datos', fields: { email: 'Correo inválido' }, canResend: true } };
  it('errMsg prefiere el mensaje de la API, luego el local y al final uno genérico', () => {
    expect(errMsg(http)).toBe('Revisa los datos');
    expect(errMsg({ message: 'sin red' })).toBe('sin red');
    expect(errMsg(null)).toBe('Ocurrió un error inesperado.');
    expect(errMsg('texto')).toBe('Ocurrió un error inesperado.');
  });
  it('fieldErrors, errCode y errExtra toleran cualquier valor', () => {
    expect(fieldErrors(http)).toEqual({ email: 'Correo inválido' });
    expect(fieldErrors(undefined)).toEqual({});
    expect(errCode(http)).toBe('VALIDATION');
    expect(errCode(42)).toBeUndefined();
    expect(errExtra(http).canResend).toBe(true);
    expect(errExtra(null)).toEqual({});
  });
});

describe('uuid', () => {
  it('genera identificadores distintos', () => {
    expect(uuid()).not.toBe(uuid());
    expect(uuid().length).toBeGreaterThan(10);
  });
});
