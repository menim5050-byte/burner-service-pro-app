// The panel file is kept exactly as it came from the USB stick: gzip + base64, with a SHA-256 of the original bytes.

async function pipe(bytes: Uint8Array, through: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(through as unknown as ReadableWritablePair<Uint8Array, Uint8Array>);
  return new Uint8Array(await new Response(stream as unknown as BodyInit).arrayBuffer());
}

export const canPack = () => typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';

export async function pack(bytes: Uint8Array): Promise<string> {
  const gz = await pipe(bytes, new CompressionStream('gzip'));
  let bin = '';
  for (let i = 0; i < gz.length; i += 0x8000) bin += String.fromCharCode(...gz.subarray(i, i + 0x8000));
  return btoa(bin);
}

export async function unpack(b64: string): Promise<Uint8Array> {
  return pipe(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), new DecompressionStream('gzip'));
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as BufferSource));
  return Array.from(h, (b) => b.toString(16).padStart(2, '0')).join('');
}
