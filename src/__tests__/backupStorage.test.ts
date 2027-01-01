import { afterEach, describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  type ClienteDoStorage,
  type ItemDoStorage,
  TAMANHO_DA_PAGINA,
  caminhoSeguro,
  clienteHttpDoStorage,
  copiaCompleta,
  inicioDaJanela,
  copiarStorage,
  formatarTotais,
  listarObjetos,
} from '../../scripts/backup/copiar-storage.mjs';

type Arquivo = { conteudo: string; atualizado: string };

function storageEmMemoria(buckets: Record<string, { publico?: boolean; arquivos: Record<string, Arquivo> }>) {
  const baixados: string[] = [];
  const cliente: ClienteDoStorage = {
    async listarBuckets() {
      return Object.entries(buckets).map(([id, bucket]) => ({ id, public: bucket.publico ?? false }));
    },
    async listar(bucket, prefixo, deslocamento, limite) {
      const base = prefixo ? `${prefixo}/` : '';
      const itens = new Map<string, ItemDoStorage>();
      for (const [nome, arquivo] of Object.entries(buckets[bucket].arquivos)) {
        if (!nome.startsWith(base)) continue;
        const resto = nome.slice(base.length);
        const [primeiro, ...demais] = resto.split('/');
        itens.set(
          primeiro,
          demais.length > 0
            ? { name: primeiro, id: null }
            : {
                name: primeiro,
                id: `id-${nome}`,
                updated_at: arquivo.atualizado,
                metadata: { size: arquivo.conteudo.length },
              },
        );
      }
      return [...itens.values()].sort((a, b) => a.name.localeCompare(b.name)).slice(deslocamento, deslocamento + limite);
    },
    async baixar(bucket, nome) {
      baixados.push(`${bucket}/${nome}`);
      return new Response(buckets[bucket].arquivos[nome].conteudo).body as ReadableStream<Uint8Array>;
    },
  };
  return { cliente, baixados };
}

const agora = new Date('2026-12-12T09:30:00Z');
const pastas: string[] = [];
const novaPasta = () => {
  const pasta = mkdtempSync(join(tmpdir(), 'storage-'));
  pastas.push(pasta);
  return pasta;
};
afterEach(() => {
  pastas.splice(0).forEach((pasta) => rmSync(pasta, { recursive: true, force: true }));
});

describe('D-1005 · a cópia dos objetos de todos os buckets', () => {
  const buckets = {
    'campo-fotos': {
      arquivos: {
        'fazenda-1/2026-12-11/foto-nova.jpg': { conteudo: 'nova', atualizado: '2026-12-11T20:00:00Z' },
        'fazenda-1/2026-11-02/foto-velha.jpg': { conteudo: 'velha', atualizado: '2026-11-02T10:00:00Z' },
      },
    },
    entrega: { arquivos: { 'fazenda-2/entrega-v3.pdf': { conteudo: 'pdf', atualizado: '2026-12-12T01:00:00Z' } } },
    publico: { publico: true, arquivos: { 'logo.png': { conteudo: 'logo', atualizado: '2026-12-12T01:00:00Z' } } },
  };

  it('a cópia diária é incremental e acumula desde o início do mês (com 48 horas de folga), de todos os buckets, inclusive os públicos', async () => {
    const { cliente, baixados } = storageEmMemoria(buckets);
    const destino = novaPasta();
    const totais = await copiarStorage({ cliente, destino, agora });

    expect(totais).toEqual({ completa: false, buckets: 3, publicos: 1, objetos: 4, copiados: 3, bytes: 11 });
    expect(baixados.sort()).toEqual(['campo-fotos/fazenda-1/2026-12-11/foto-nova.jpg', 'entrega/fazenda-2/entrega-v3.pdf', 'publico/logo.png']);
    expect(readFileSync(join(destino, 'objetos/campo-fotos/fazenda-1/2026-12-11/foto-nova.jpg'), 'utf8')).toBe('nova');
    expect(readFileSync(join(destino, 'objetos/publico/logo.png'), 'utf8')).toBe('logo');

    const manifesto = JSON.parse(readFileSync(join(destino, 'manifesto.json'), 'utf8'));
    expect(manifesto.completa).toBe(false);
    expect(manifesto.buckets.map((bucket: { bucket: string }) => bucket.bucket)).toEqual(['campo-fotos', 'entrega', 'publico']);
    expect(manifesto.buckets.map((bucket: { publico: boolean }) => bucket.publico)).toEqual([false, false, true]);
    expect(manifesto.buckets[0].objetos).toHaveLength(2);
    expect(manifesto.buckets[0].copiados).toEqual(['fazenda-1/2026-12-11/foto-nova.jpg']);
  });

  it('a janela incremental começa no dia 1 do mês, menos 48 horas, para não perder objeto se um dia falhar', () => {
    expect(inicioDaJanela(agora).toISOString()).toBe('2026-11-29T00:00:00.000Z');
    expect(inicioDaJanela(new Date('2027-01-01T02:00:00Z')).toISOString()).toBe('2026-11-29T00:00:00.000Z');
  });

  it('nos dias 1 e 2 do mês (fuso da fazenda) ou quando pedida, a cópia é completa', async () => {
    expect(copiaCompleta({ agora: new Date('2026-12-01T06:30:00Z') })).toBe(true);
    expect(copiaCompleta({ agora: new Date('2026-12-02T06:30:00Z') })).toBe(true);
    expect(copiaCompleta({ agora: new Date('2026-12-03T06:30:00Z') })).toBe(false);
    expect(copiaCompleta({ agora: new Date('2026-12-01T02:00:00Z') })).toBe(false);
    expect(copiaCompleta({ agora, pedida: true })).toBe(true);

    const { cliente } = storageEmMemoria(buckets);
    const totais = await copiarStorage({ cliente, destino: novaPasta(), agora, completaPedida: true });
    expect(totais).toMatchObject({ completa: true, objetos: 4, copiados: 4, bytes: 16 });
  });

  it('falha quando o Storage não devolve nenhum bucket, em vez de guardar uma cópia vazia', async () => {
    const { cliente } = storageEmMemoria({});
    await expect(copiarStorage({ cliente, destino: novaPasta(), agora })).rejects.toThrow('nenhum bucket');
  });

  it('percorre todas as páginas da listagem', async () => {
    const arquivos = Object.fromEntries(
      Array.from({ length: TAMANHO_DA_PAGINA + 5 }, (_, indice) => [
        `f${String(indice).padStart(5, '0')}.jpg`,
        { conteudo: 'x', atualizado: '2026-12-12T01:00:00Z' },
      ]),
    );
    const { cliente } = storageEmMemoria({ grande: { arquivos } });
    expect(await listarObjetos(cliente, 'grande')).toHaveLength(TAMANHO_DA_PAGINA + 5);
  });

  it('recusa nome de objeto que sairia da pasta da cópia', () => {
    expect(() => caminhoSeguro('/tmp/copia', 'objetos', 'campo-fotos', '../../../etc/passwd')).toThrow(/fora da pasta/);
    expect(caminhoSeguro('/tmp/copia', 'objetos', 'b', 'a/b.jpg')).toBe('/tmp/copia/objetos/b/a/b.jpg');
  });

  it('o log mostra só totais, sem nome de objeto', async () => {
    const { cliente } = storageEmMemoria(buckets);
    const texto = formatarTotais(await copiarStorage({ cliente, destino: novaPasta(), agora }));
    expect(texto).toBe(
      'cópia incremental do Storage: 3 bucket(s), 1 público(s), 4 objeto(s) listado(s), 3 copiado(s), 11 bytes',
    );
    expect(texto).not.toMatch(/fazenda|foto|entrega/);
  });

  it('o adaptador HTTP fala com a API de Storage com a chave de serviço', async () => {
    const chamadas: Array<{ url: string; init?: Record<string, unknown> }> = [];
    const buscar = async (url: string, init?: Record<string, unknown>) => {
      chamadas.push({ url, init });
      return new Response(url.endsWith('/bucket') ? '[{"id":"campo-fotos","public":false}]' : '[]', { status: 200 });
    };
    const cliente = clienteHttpDoStorage({ url: 'https://projeto.supabase.co/', chave: 'chave-de-teste', buscar });
    await cliente.listarBuckets();
    await cliente.listar('campo-fotos', 'fazenda 1', 0, 1000);
    await cliente.baixar('campo-fotos', 'fazenda 1/foto #1.jpg');

    expect(chamadas.map((chamada) => chamada.url)).toEqual([
      'https://projeto.supabase.co/storage/v1/bucket',
      'https://projeto.supabase.co/storage/v1/object/list/campo-fotos',
      'https://projeto.supabase.co/storage/v1/object/authenticated/campo-fotos/fazenda%201/foto%20%231.jpg',
    ]);
    expect(chamadas[1].init).toMatchObject({ method: 'POST' });
    expect(JSON.parse(String(chamadas[1].init?.body))).toMatchObject({ prefix: 'fazenda 1', limit: 1000, offset: 0 });
    expect(chamadas[0].init?.headers).toMatchObject({ apikey: 'chave-de-teste', Authorization: 'Bearer chave-de-teste' });
  });

  it('o adaptador HTTP falha com o código, sem expor a resposta', async () => {
    const buscar = async () => new Response('detalhe interno', { status: 403 });
    const cliente = clienteHttpDoStorage({ url: 'https://projeto.supabase.co', chave: 'chave-de-teste', buscar });
    await expect(cliente.listarBuckets()).rejects.toThrow('Storage respondeu 403 ao listar os buckets');
  });
});
