/**
 * Cálculo universal de hash SHA-256 (Node 22+ y navegador vía Web Crypto API).
 * Usado exclusivamente para integridad y deduplicación pre-IA de documentos.
 */

export async function computeSha256(
  input: ArrayBuffer | Uint8Array
): Promise<string> {
  const bytes =
    input instanceof Uint8Array
      ? input
      : new Uint8Array(input);

  // Crear copia respaldada por ArrayBuffer estándar para máxima compatibilidad TS/WebCrypto
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);

  const hashBuffer = await globalThis.crypto.subtle.digest("SHA-256", copy.buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function computeFileSha256(file: Blob): Promise<string> {
  const buffer = await file.arrayBuffer();
  return computeSha256(buffer);
}
