import { describe, expect, it } from 'vitest';
import { parseAcceptInvite, parseLogin, parseNewPassword, parseRegister, parseRegisterEstablishment } from './auth.validation';

const valid = { name: ' Ana  Pérez ', email: ' ANA@Dominio.com ', phone: '+51 987654321', password: 'Clave2026!', acceptTerms: true, role: 'ADMIN' };
const fieldsOf = (fn: () => unknown) => { try { fn(); } catch (e) { return Object.keys((e as { extra: { fields: object } }).extra.fields).sort(); } return []; };

describe('registro de cliente', () => {
  it('normaliza los datos y descarta campos que no corresponden (como role)', () => {
    const d = parseRegister(valid);
    expect(d).toEqual({ name: 'Ana Pérez', email: 'ana@dominio.com', phone: '987654321', password: 'Clave2026!' });
    expect('role' in d).toBe(false);
  });
  it('informa todos los campos inválidos juntos', () => {
    expect(fieldsOf(() => parseRegister({}))).toEqual(['acceptTerms', 'email', 'name', 'password', 'phone']);
    expect(fieldsOf(() => parseRegister({ ...valid, acceptTerms: 'true' }))).toEqual(['acceptTerms']);
    expect(fieldsOf(() => parseRegister(null))).toContain('email');
  });
});

describe('registro del establecimiento', () => {
  it('exige un nombre de al menos 2 caracteres', () => {
    expect(parseRegisterEstablishment({ ...valid, establishmentName: '  Glam  ' }).establishmentName).toBe('Glam');
    expect(fieldsOf(() => parseRegisterEstablishment({ ...valid, establishmentName: ' G ' }))).toEqual(['establishmentName']);
  });
});

describe('inicio de sesión y contraseñas', () => {
  it('parseLogin nunca lanza y normaliza el correo', () => {
    expect(parseLogin({ email: ' A@B.com ', password: 'x' })).toEqual({ email: 'a@b.com', password: 'x' });
    expect(parseLogin(undefined)).toEqual({ email: '', password: '' });
    expect(parseLogin({ email: 1, password: 2 })).toEqual({ email: '', password: '' });
  });
  it('parseNewPassword valida el largo', () => {
    expect(parseNewPassword({ password: 'Clave2026!' })).toBe('Clave2026!');
    expect(fieldsOf(() => parseNewPassword({ password: 'corta' }))).toEqual(['password']);
  });
});

describe('aceptar invitación', () => {
  it('el celular es opcional pero, si viene, debe ser válido', () => {
    expect(parseAcceptInvite({ token: 't', name: 'Luis Díaz', password: 'Clave2026!' }).phone).toBe('');
    expect(parseAcceptInvite({ token: 't', name: 'Luis Díaz', password: 'Clave2026!', phone: '912345678' }).phone).toBe('912345678');
    expect(fieldsOf(() => parseAcceptInvite({ token: 't', name: 'Luis Díaz', password: 'Clave2026!', phone: '123' }))).toEqual(['phone']);
  });
});
