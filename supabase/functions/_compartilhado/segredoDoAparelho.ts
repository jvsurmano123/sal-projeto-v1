export async function hashDoSegredo(segredo: string): Promise<string> {
  const bytes = new TextEncoder().encode(segredo);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}
