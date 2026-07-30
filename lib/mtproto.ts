/* eslint-disable @typescript-eslint/no-explicit-any */

const { TelegramClient, Api } = require("telegram");
const { StringSession } = require("telegram/sessions");

import bigInt from "big-integer";

// import {
//   getTelegramSessionForUser,
//   clearTelegramSessionForUser,
// } from "./firebase";
import {
  getTelegramSessionForUser,
  clearTelegramSessionForUser,
} from "./firebaseServer";
// Per-user client cache
const _clients = new Map<string, any>();

function isSessionError(error: any): boolean {
  const msg = error?.errorMessage || error?.message || "";

  return (
    msg.includes("AUTH_KEY_DUPLICATED") ||
    msg.includes("SESSION_REVOKED") ||
    msg.includes("AUTH_KEY_UNREGISTERED")
  );
}

async function handleTelegramError(
  error: any,
  ownerUid: string
): Promise<void> {
  console.error("Telegram Error:", error);

  if (isSessionError(error)) {
    console.log(
      "Telegram session invalid for uid:",
      ownerUid,
      "— clearing."
    );

    _clients.delete(ownerUid);

    await clearTelegramSessionForUser(ownerUid);

    throw new Error("TELEGRAM_LOGIN_REQUIRED");
  }

  throw error;
}

export async function getClient(ownerUid: string) {
  const existing = _clients.get(ownerUid);

  if (existing?.connected) {
    return existing;
  }

  _clients.delete(ownerUid);

  try {
    const apiId = Number(process.env.TELEGRAM_API_ID);
    const apiHash = process.env.TELEGRAM_API_HASH;

    if (!apiId || Number.isNaN(apiId)) {
      throw new Error("Invalid TELEGRAM_API_ID");
    }

    if (!apiHash) {
      throw new Error("Missing TELEGRAM_API_HASH");
    }

    const sessionString = await getTelegramSessionForUser(ownerUid);

    if (!sessionString) {
      throw new Error("TELEGRAM_LOGIN_REQUIRED");
    }

    const session = new StringSession(sessionString);

    // Temporary diagnostics
    console.log(
      "Session type:",
      session.constructor.name
    );

    console.log(
      "instanceof StringSession:",
      session instanceof StringSession
    );

    const client = new TelegramClient(
      session,
      apiId,
      apiHash,
      {
        connectionRetries: 5,
      }
    );

    await client.connect();

    _clients.set(ownerUid, client);

    console.log(
      "Telegram client connected for uid:",
      ownerUid
    );

    return client;
  } catch (error) {
    await handleTelegramError(error, ownerUid);
    throw error;
  }
}

async function invokeSafe<T>(
  fn: () => Promise<T>,
  ownerUid: string
): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    await handleTelegramError(error, ownerUid);
    throw error;
  }
}

export async function createChannel(
  ownerUid: string,
  title: string,
  about: string
) {
  const client = await getClient(ownerUid);

  const result: any = await invokeSafe(
    () =>
      client.invoke(
        new Api.channels.CreateChannel({
          title,
          about,
          megagroup: true,
          broadcast: false,
        })
      ),
    ownerUid
  );

  const channel = result.chats[0];

  const channelId = channel.id.toString();
  const accessHash = channel.accessHash.toString();

  const inputChannel = new Api.InputChannel({
    channelId: bigInt(channel.id),
    accessHash: bigInt(channel.accessHash.toString()),
  });

  const inviteResult: any = await invokeSafe(
    () =>
      client.invoke(
        new Api.messages.ExportChatInvite({
          peer: inputChannel,
        })
      ),
    ownerUid
  );

  return {
    channelId,
    accessHash,
    inviteLink: inviteResult.link,
  };
}

export async function uploadFileToChannel(
  ownerUid: string,
  channelId: string,
  accessHash: string,
  fileBuffer: Buffer,
  fileName: string,
  caption: string,
  mimeType: string
): Promise<{ messageId: number; fileId: string }> {
  const client = await getClient(ownerUid);

  const peer = new Api.InputPeerChannel({
    channelId: bigInt(channelId),
    accessHash: bigInt(accessHash),
  });

  const isPhoto =
    mimeType.startsWith("image/") &&
    !fileName.endsWith(".gif");

  const result: any = await invokeSafe(
    () =>
      client.sendFile(peer, {
        file: fileBuffer,
        caption,
        attributes: [
          new Api.DocumentAttributeFilename({
            fileName,
          }),
        ],
        forceDocument: !isPhoto,
      }),
    ownerUid
  );

  const mediaId = isPhoto
    ? result?.media?.photo?.id?.toString()
    : result?.media?.document?.id?.toString();

  return {
    messageId: result.id,
    fileId: mediaId ?? result.id.toString(),
  };
}

export async function getFileDownloadBuffer(
  ownerUid: string,
  channelId: string,
  accessHash: string,
  messageId: number
): Promise<Buffer> {
  const client = await getClient(ownerUid);

  const messages: any = await invokeSafe(
    () =>
      client.invoke(
        new Api.channels.GetMessages({
          channel: new Api.InputChannel({
            channelId: bigInt(channelId),
            accessHash: bigInt(accessHash),
          }),
          id: [
            new Api.InputMessageID({
              id: messageId,
            }),
          ],
        })
      ),
    ownerUid
  );

  const msg = messages.messages[0];

  if (!msg?.media) {
    throw new Error("No media in message");
  }

  return (await invokeSafe(
    () => client.downloadMedia(msg.media, {}) as Promise<Buffer>,
    ownerUid
  )) as Buffer;
}

export async function deleteChannelMessage(
  ownerUid: string,
  channelId: string,
  accessHash: string,
  messageId: number
) {
  const client = await getClient(ownerUid);

  await invokeSafe(
    () =>
      client.invoke(
        new Api.channels.DeleteMessages({
          channel: new Api.InputChannel({
            channelId: bigInt(channelId),
            accessHash: bigInt(accessHash),
          }),
          id: [messageId],
        })
      ),
    ownerUid
  );
}

export async function deleteChannel(
  ownerUid: string,
  channelId: string,
  accessHash: string
) {
  const client = await getClient(ownerUid);

  await invokeSafe(
    () =>
      client.invoke(
        new Api.channels.DeleteChannel({
          channel: new Api.InputChannel({
            channelId: bigInt(channelId),
            accessHash: bigInt(accessHash),
          }),
        })
      ),
    ownerUid
  );
}
export async function deleteMessageFromChannel(
  ownerUid: string,
  channelId: string,
  accessHash: string,
  messageId: number
) {
  const client = await getClient(ownerUid);

  const channel = new Api.InputPeerChannel({
    channelId: BigInt(channelId),
    accessHash: BigInt(accessHash),
  });

  await client.invoke(
    new Api.channels.DeleteMessages({
      channel,
      id: [messageId],
    })
  );
}