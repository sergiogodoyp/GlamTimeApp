// Conexión SMTP. Sin SMTP_HOST (o en TEST_MODE) no hay transporte: los correos solo quedan en la tabla outbox.
import nodemailer from 'nodemailer';
import { config } from './config';

const { mail } = config;

export const transport = mail.host && !config.testMode
  ? nodemailer.createTransport({
      host: mail.host,
      port: mail.port,
      secure: mail.secure,
      auth: mail.user ? { user: mail.user, pass: mail.pass } : undefined,
      connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 10000,
    })
  : null;

export async function sendSmtp(to: string, subject: string, body: string): Promise<void> {
  if (!transport) throw new Error('SMTP no configurado');
  await transport.sendMail({ from: mail.from, to, subject, text: body });
}
