import nodemailer from "nodemailer";
import type { Config } from "../config.js";

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

/** Sends one email. The API uses it for sign-up and password-reset codes. */
export interface Mailer {
  send(msg: MailMessage): Promise<void>;
}

type TransportOptions = Parameters<typeof nodemailer.createTransport>[0];

/**
 * SMTP settings from the environment, or null when no mail service is set up.
 * SMTP_URL wins; otherwise SMTP_HOST + SMTP_USER + SMTP_PASSWORD (port 465 means TLS from the start,
 * any other port upgrades with STARTTLS).
 */
export function smtpTransport(config: Config): TransportOptions | null {
  if (config.SMTP_URL) return config.SMTP_URL;
  if (config.SMTP_HOST && config.SMTP_USER && config.SMTP_PASSWORD) {
    return {
      host: config.SMTP_HOST,
      port: config.SMTP_PORT,
      secure: config.SMTP_PORT === 465,
      requireTLS: config.SMTP_PORT !== 465,
      auth: { user: config.SMTP_USER, pass: config.SMTP_PASSWORD },
    };
  }
  return null;
}

export const fromAddress = (config: Config) => config.SMTP_SENDER ?? config.SMTP_FROM;

export function createMailer(config: Config): Mailer | null {
  const options = smtpTransport(config);
  if (!options) return null;
  const transport = nodemailer.createTransport(options);
  const from = fromAddress(config);
  return {
    async send(msg) {
      await transport.sendMail({ from, to: msg.to, subject: msg.subject, text: msg.text });
    },
  };
}
