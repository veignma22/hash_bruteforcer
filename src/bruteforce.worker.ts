/// <reference lib="webworker" />

const CHARS = "abcdefghijklmnopqrstuvwxyz0123456789";
const PEPPER = "cajovna-2025-";
const encoder = new TextEncoder();

async function hashPassword(password: string): Promise<string> { // https://chatgpt.com/c/69650d6b-a0e8-8332-8c8d-2e04c8ff46c4
  const data = encoder.encode(PEPPER + password);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
}

// údaje uživatele
type UserRow = {
  name: string;
  email: string;
  hash: string;
};

// generovani hesel z charsetu
function generatePasswords(length: number): string[] { // https://chatgpt.com/c/69650d6b-a0e8-8332-8c8d-2e04c8ff46c4
  const indexes = Array(length).fill(0);
  const results: string[] = [];

  while (true) {
    results.push(indexes.map(i => CHARS[i]).join(""));

    let pos = length - 1;
    while (pos >= 0) {
      indexes[pos]++;
      if (indexes[pos] < CHARS.length) break;
      indexes[pos] = 0;
      pos--;
    }

    if (pos < 0) break;
  }

  return results;
}


self.onmessage = async (e: MessageEvent) => {
  const { users, minLen, maxLen } = e.data as {
    users: UserRow[];
    minLen: number;
    maxLen: number;
  };

  const targets = new Map<string, UserRow>();
  users.forEach(u => targets.set(u.hash.toLowerCase(), u));

  let tested = 0;

  for (let len = minLen; len <= maxLen; len++) {
    for (const password of generatePasswords(len)) {
      const hash = await hashPassword(password);
      tested++;

      if (targets.has(hash)) {
        self.postMessage({
          type: "FOUND",
          payload: {
            ...targets.get(hash)!,
            password
          }
        });
        targets.delete(hash);
      }

      if (tested % 50 === 0) {
        self.postMessage({ type: "PROGRESS", tested });
      }

      if (targets.size === 0) {
        self.postMessage({ type: "DONE" });
        return;
      }
    }
  }

  self.postMessage({ type: "DONE" });
};
