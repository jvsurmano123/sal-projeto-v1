type Bytes = Uint8Array;

export type ChaveDeCifra = Awaited<ReturnType<typeof crypto.subtle.importKey>>;

export type ParDoServidor = {
  readonly privada: ChaveDeCifra;
  readonly publica: Bytes;
};

export type PedidoDeCifra = {
  readonly chavePublicaDoAparelho: Bytes;
  readonly segredoDoAparelho: Bytes;
  readonly conteudo: Bytes;
  readonly sal?: Bytes;
  readonly parDoServidor?: ParDoServidor;
};

export type ChavesVapid = {
  readonly publica: string;
  readonly privada: string;
};

export type PedidoDeAssinatura = {
  readonly chaves: ChavesVapid;
  readonly audiencia: string;
  readonly contato: string;
  readonly expiraEmSegundos: number;
};

const TAMANHO_DO_REGISTRO = 4096;
const TAMANHO_DA_CHAVE_PUBLICA = 65;
const TAMANHO_DO_SAL = 16;
const TAMANHO_DA_CEK = 16;
const TAMANHO_DO_NONCE = 12;
const DELIMITADOR_DO_ULTIMO_REGISTRO = 2;
const CURVA = 'P-256';

const codificador = new TextEncoder();

export function deBase64Url(texto: string): Bytes {
  const base64 = texto.replace(/-/g, '+').replace(/_/g, '/');
  const completo = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binario = atob(completo);
  const bytes = new Uint8Array(binario.length);
  for (let posicao = 0; posicao < binario.length; posicao += 1) bytes[posicao] = binario.charCodeAt(posicao);
  return bytes;
}

export function paraBase64Url(bytes: Uint8Array): string {
  let binario = '';
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function juntar(...partes: ReadonlyArray<Uint8Array>): Bytes {
  const total = partes.reduce((soma, parte) => soma + parte.length, 0);
  const saida = new Uint8Array(total);
  let posicao = 0;
  for (const parte of partes) {
    saida.set(parte, posicao);
    posicao += parte.length;
  }
  return saida;
}

function texto(valor: string): Bytes {
  return juntar(codificador.encode(valor));
}

async function hmac(chave: Bytes, entrada: Bytes): Promise<Bytes> {
  const importada = await crypto.subtle.importKey('raw', chave, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', importada, entrada));
}

function jwkDaChavePublica(publica: Bytes): { readonly x: string; readonly y: string } {
  if (publica.length !== TAMANHO_DA_CHAVE_PUBLICA || publica[0] !== 4) {
    throw new Error('chave pública P-256 inválida');
  }
  return { x: paraBase64Url(publica.subarray(1, 33)), y: paraBase64Url(publica.subarray(33, 65)) };
}

export async function importarChavePrivada(
  privada: string,
  publica: Bytes,
  algoritmo: 'ECDH' | 'ECDSA',
): Promise<ChaveDeCifra> {
  const usos: KeyUsage[] = algoritmo === 'ECDH' ? ['deriveBits'] : ['sign'];
  return await crypto.subtle.importKey(
    'jwk',
    { kty: 'EC', crv: CURVA, d: privada, ...jwkDaChavePublica(publica), ext: true },
    { name: algoritmo, namedCurve: CURVA },
    false,
    usos,
  );
}

async function parNovo(): Promise<ParDoServidor> {
  const par = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: CURVA }, true, ['deriveBits']);
  return { privada: par.privateKey, publica: new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey)) };
}

function cabecalho(sal: Bytes, publica: Bytes): Bytes {
  const tamanho = new Uint8Array(4);
  new DataView(tamanho.buffer).setUint32(0, TAMANHO_DO_REGISTRO);
  return juntar(sal, tamanho, new Uint8Array([publica.length]), publica);
}

type Derivacao = {
  readonly pedido: PedidoDeCifra;
  readonly servidor: ParDoServidor;
  readonly sal: Bytes;
};

async function segredoCompartilhado(pedido: PedidoDeCifra, servidor: ParDoServidor): Promise<Bytes> {
  const publicaDoAparelho = await crypto.subtle.importKey(
    'raw',
    pedido.chavePublicaDoAparelho,
    { name: 'ECDH', namedCurve: CURVA },
    false,
    [],
  );
  return new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: publicaDoAparelho }, servidor.privada, 256),
  );
}

async function derivar(prk: Bytes, rotulo: string, tamanho: number): Promise<Bytes> {
  return (await hmac(prk, juntar(texto(rotulo), new Uint8Array([0, 1])))).slice(0, tamanho);
}

async function chaveENonce({ pedido, servidor, sal }: Derivacao): Promise<{ cek: Bytes; nonce: Bytes }> {
  const prkDaChave = await hmac(pedido.segredoDoAparelho, await segredoCompartilhado(pedido, servidor));
  const infoDaChave = juntar(
    texto('WebPush: info'),
    new Uint8Array([0]),
    pedido.chavePublicaDoAparelho,
    servidor.publica,
  );
  const ikm = await hmac(prkDaChave, juntar(infoDaChave, new Uint8Array([1])));
  const prk = await hmac(sal, ikm);
  return {
    cek: await derivar(prk, 'Content-Encoding: aes128gcm', TAMANHO_DA_CEK),
    nonce: await derivar(prk, 'Content-Encoding: nonce', TAMANHO_DO_NONCE),
  };
}

export async function cifrarParaWebPush(pedido: PedidoDeCifra): Promise<Bytes> {
  if (pedido.segredoDoAparelho.length !== 16) throw new Error('segredo de autenticação do aparelho inválido');
  const sal = pedido.sal ?? crypto.getRandomValues(new Uint8Array(TAMANHO_DO_SAL));
  const servidor = pedido.parDoServidor ?? (await parNovo());
  const { cek, nonce } = await chaveENonce({ pedido, servidor, sal });
  const chaveDoConteudo = await crypto.subtle.importKey('raw', cek, { name: 'AES-GCM' }, false, ['encrypt']);
  const cifrado = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: nonce },
      chaveDoConteudo,
      juntar(pedido.conteudo, new Uint8Array([DELIMITADOR_DO_ULTIMO_REGISTRO])),
    ),
  );
  return juntar(cabecalho(sal, servidor.publica), cifrado);
}

export async function assinaturaVapid(pedido: PedidoDeAssinatura): Promise<string> {
  const publica = deBase64Url(pedido.chaves.publica);
  const privada = await importarChavePrivada(pedido.chaves.privada, publica, 'ECDSA');
  const cabecalhoDoToken = paraBase64Url(texto(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const corpoDoToken = paraBase64Url(
    texto(JSON.stringify({ aud: pedido.audiencia, exp: pedido.expiraEmSegundos, sub: pedido.contato })),
  );
  const assinado = `${cabecalhoDoToken}.${corpoDoToken}`;
  const assinatura = new Uint8Array(
    await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, privada, texto(assinado)),
  );
  return `vapid t=${assinado}.${paraBase64Url(assinatura)}, k=${pedido.chaves.publica}`;
}
