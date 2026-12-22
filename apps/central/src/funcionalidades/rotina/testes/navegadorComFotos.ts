import { vi } from 'vitest';

const BYTES_DA_FOTO = 1000;
const DO_NAVEGADOR = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'getContext');

export function ligarFotosNoNavegador(): void {
  let feitas = 0;
  vi.stubGlobal('fetch', () => Promise.resolve(new Response('foto')));
  vi.stubGlobal('createImageBitmap', () => Promise.resolve({ width: 4000, height: 3000, close: () => undefined }));
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
    feitas += 1;
    return `blob:teste/${String(feitas)}`;
  });
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    value: () => ({ drawImage: () => undefined }),
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((entregar) => {
    entregar(new Blob([new Uint8Array(BYTES_DA_FOTO)]));
  });
}

export function desligarFotosDoNavegador(): void {
  if (DO_NAVEGADOR !== undefined) Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', DO_NAVEGADOR);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
}
