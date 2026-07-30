import { TelegramClient } from "telegram";

export interface AuthSession {
  client: TelegramClient;
  phoneCodeHash: string;
}

declare global {
  var telegramAuthSessions:
    | Map<string, AuthSession>
    | undefined;
}

export const authSessions =
  global.telegramAuthSessions ??
  new Map<string, AuthSession>();

if (!global.telegramAuthSessions) {
  global.telegramAuthSessions = authSessions;
}