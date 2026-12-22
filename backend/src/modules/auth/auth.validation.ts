// Validación de las entradas del módulo de autenticación. Devuelve datos ya normalizados (DTO) o lanza VALIDATION con los campos fallidos.
import { bad, normEmail, normPhone, validEmail, validPassword, validPersonName } from '../../core';

export type FieldErrors = Record<string, string>;
export const fieldError = (fields: FieldErrors) => bad('VALIDATION', 'Revisa los datos ingresados.', { fields });
const PASSWORD_MSG = 'La contraseña debe tener entre 8 y 64 caracteres.';
type Body = Record<string, unknown>;
const asBody = (b: unknown): Body => (b && typeof b === 'object' ? (b as Body) : {});

export interface AccountInput { name: string; email: string; phone: string; password: string }

/** Campos comunes de registro de cliente y de establecimiento. `fields` acumula los errores. */
function accountFields(b: Body, fields: FieldErrors): AccountInput {
  const name = validPersonName(b.name);
  if (!name) fields.name = 'Ingresa un nombre válido (2 a 100 letras).';
  const email = normEmail(b.email);
  if (!validEmail(email)) fields.email = 'Ingresa un correo válido.';
  const phone = normPhone(b.phone);
  if (!phone) fields.phone = 'Ingresa un celular de 9 dígitos que empiece con 9.';
  if (!validPassword(b.password)) fields.password = PASSWORD_MSG;
  if (b.acceptTerms !== true) fields.acceptTerms = 'Debes aceptar los términos y la política de datos personales.';
  return { name: name ?? '', email, phone: phone ?? '', password: typeof b.password === 'string' ? b.password : '' };
}

export function parseRegister(body: unknown): AccountInput {
  const fields: FieldErrors = {};
  const input = accountFields(asBody(body), fields);
  if (Object.keys(fields).length) throw fieldError(fields);
  return input;
}

export function parseRegisterEstablishment(body: unknown): AccountInput & { establishmentName: string } {
  const b = asBody(body);
  const fields: FieldErrors = {};
  const establishmentName = typeof b.establishmentName === 'string' ? b.establishmentName.trim() : '';
  if (establishmentName.length < 2) fields.establishmentName = 'Ingresa el nombre del establecimiento.';
  const input = accountFields(b, fields);
  if (Object.keys(fields).length) throw fieldError(fields);
  return { ...input, establishmentName };
}

export function parseLogin(body: unknown): { email: string; password: string } {
  const b = asBody(body);
  return { email: normEmail(b.email), password: typeof b.password === 'string' ? b.password : '' };
}

export const parseToken = (body: unknown): string => String(asBody(body).token ?? '');
export const parseEmail = (body: unknown): string => normEmail(asBody(body).email);

export function parseNewPassword(body: unknown): string {
  const password = asBody(body).password;
  if (!validPassword(password)) throw fieldError({ password: PASSWORD_MSG });
  return password;
}

export function parseAcceptInvite(body: unknown): { token: string; name: string; phone: string; password: string } {
  const b = asBody(body);
  const fields: FieldErrors = {};
  const name = validPersonName(b.name);
  if (!name) fields.name = 'Ingresa un nombre válido.';
  if (!validPassword(b.password)) fields.password = PASSWORD_MSG;
  let phone = '';
  if (b.phone) {
    phone = normPhone(b.phone) ?? '';
    if (!phone) fields.phone = 'Celular inválido.';
  }
  if (Object.keys(fields).length) throw fieldError(fields);
  return { token: parseToken(body), name: name!, phone, password: b.password as string };
}
