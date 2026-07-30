const DB_URL = process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL;

export async function dbSet(path: string, idToken: string, data: unknown) {
  const res = await fetch(`${DB_URL}/${path}.json?auth=${idToken}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`DB write failed (${res.status}): ${err}`);
  }
  return res.json();
}

export async function dbGet(path: string, idToken: string) {
  const res = await fetch(`${DB_URL}/${path}.json?auth=${idToken}`);
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`DB read failed (${res.status}): ${err}`);
  }
  return res.json();
}

export async function dbRemove(path: string, idToken: string) {
  const res = await fetch(`${DB_URL}/${path}.json?auth=${idToken}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`DB delete failed (${res.status}): ${err}`);
  }
  return res.json();
}