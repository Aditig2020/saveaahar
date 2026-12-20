import nodemailer from "nodemailer";
import * as webpush from "web-push";
import type { Config } from "../config.js";
import { fromAddress, smtpTransport } from "../lib/mailer.js";

/** One message for one person on one external channel. */
export interface OutboundMessage {
  title: string;
  body: string;
  /** Absolute link into the web app, if the notification has one. */
  url: string | null;
  to: {
    email: string;
    name: string;
    telegramChatId: string | null;
    webPushSubscription: webpush.PushSubscription | null;
  };
}

/** "sent", or "skipped" when this person can't be reached on the channel (nothing to retry). Throw to retry. */
export type SendResult = "sent" | "skipped";

export interface ChannelDriver {
  readonly name: "email" | "telegram" | "webpush";
  send(msg: OutboundMessage): Promise<SendResult>;
}

export type Channels = Partial<Record<ChannelDriver["name"], ChannelDriver>>;

class EmailChannel implements ChannelDriver {
  readonly name = "email" as const;
  private readonly transport: ReturnType<typeof nodemailer.createTransport>;
  constructor(options: Parameters<typeof nodemailer.createTransport>[0], private readonly from: string) {
    this.transport = nodemailer.createTransport(options);
  }
  async send(msg: OutboundMessage): Promise<SendResult> {
    await this.transport.sendMail({
      from: this.from,
      to: msg.to.email,
      subject: msg.title,
      text: msg.url ? `${msg.body}\n\n${msg.url}` : msg.body,
    });
    return "sent";
  }
}

class TelegramChannel implements ChannelDriver {
  readonly name = "telegram" as const;
  constructor(private readonly token: string) {}
  async send(msg: OutboundMessage): Promise<SendResult> {
    if (!msg.to.telegramChatId) return "skipped";
    const res = await fetch(`https://api.telegram.org/bot${this.token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chat_id: msg.to.telegramChatId,
        text: [msg.title, msg.body, msg.url].filter(Boolean).join("\n\n"),
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status === 400 || res.status === 403) return "skipped"; // chat gone or bot blocked: retrying won't help
    if (!res.ok) throw new Error(`telegram responded ${res.status}`);
    return "sent";
  }
}

class WebPushChannel implements ChannelDriver {
  readonly name = "webpush" as const;
  constructor(publicKey: string, privateKey: string, subject: string) {
    webpush.setVapidDetails(subject, publicKey, privateKey);
  }
  async send(msg: OutboundMessage): Promise<SendResult> {
    if (!msg.to.webPushSubscription) return "skipped";
    try {
      await webpush.sendNotification(msg.to.webPushSubscription, JSON.stringify({ title: msg.title, body: msg.body, url: msg.url }), {
        TTL: 3600,
      });
      return "sent";
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) return "skipped"; // subscription expired
      throw err;
    }
  }
}

/** Only channels whose settings are present are created. With none, every outbox row is marked skipped. */
export function createChannels(config: Config): Channels {
  const channels: Channels = {};
  const smtp = smtpTransport(config);
  if (smtp) channels.email = new EmailChannel(smtp, fromAddress(config));
  if (config.TELEGRAM_BOT_TOKEN) channels.telegram = new TelegramChannel(config.TELEGRAM_BOT_TOKEN);
  if (config.VAPID_PUBLIC_KEY && config.VAPID_PRIVATE_KEY) {
    channels.webpush = new WebPushChannel(config.VAPID_PUBLIC_KEY, config.VAPID_PRIVATE_KEY, config.VAPID_SUBJECT);
  }
  return channels;
}
