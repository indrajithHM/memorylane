const BASE = `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}`;
const CHAT_ID = process.env.TELEGRAM_CHAT_ID!;

export async function sendDocument(formData: FormData) {
  formData.append("chat_id", CHAT_ID);
  const res = await fetch(`${BASE}/sendDocument`, { method: "POST", body: formData });
  if (!res.ok) throw new Error(`Telegram error: ${res.statusText}`);
  return res.json();
}

export async function sendPhoto(formData: FormData) {
  formData.append("chat_id", CHAT_ID);
  const res = await fetch(`${BASE}/sendPhoto`, { method: "POST", body: formData });
  if (!res.ok) throw new Error(`Telegram error: ${res.statusText}`);
  return res.json();
}

export async function getFileUrl(fileId: string): Promise<string> {
  const res = await fetch(`${BASE}/getFile?file_id=${fileId}`);
  const data = await res.json();
  if (!data.ok) throw new Error(data.description);
  return `https://api.telegram.org/file/bot${process.env.TELEGRAM_BOT_TOKEN}/${data.result.file_path}`;
}

export async function deleteMessage(messageId: number) {
  const res = await fetch(`${BASE}/deleteMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: CHAT_ID, message_id: messageId }),
  });
  return res.json();
}
