import { createWriteStream, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

export const TAMANHO_DA_PAGINA = 1000;
export const MARGEM_EM_HORAS = 48;
export const DIAS_DA_COPIA_COMPLETA = [1, 2];
export const FUSO_DA_COPIA = 'America/Sao_Paulo';

function partesDaData(agora, fuso) {
  const partes = new Intl.DateTimeFormat('en-US', { timeZone: fuso, year: 'numeric', month: 'numeric', day: 'numeric' })
    .formatToParts(agora)
    .reduce((acumulado, parte) => ({ ...acumulado, [parte.type]: Number(parte.value) }), {});
  return { ano: partes.year, mes: partes.month, dia: partes.day };
}

export function diaDoMes(agora, fuso = FUSO_DA_COPIA) {
  return partesDaData(agora, fuso).dia;
}

export function copiaCompleta({ agora, pedida = false }) {
  return pedida || DIAS_DA_COPIA_COMPLETA.includes(diaDoMes(agora));
}

export function inicioDaJanela(agora, fuso = FUSO_DA_COPIA) {
  const { ano, mes } = partesDaData(agora, fuso);
  return new Date(Date.UTC(ano, mes - 1, 1) - MARGEM_EM_HORAS * 60 * 60 * 1000);
}

export function momentoDoObjeto(objeto) {
  const texto = objeto.updated_at ?? objeto.created_at ?? null;
  const momento = texto ? new Date(texto) : null;
  return momento && !Number.isNaN(momento.getTime()) ? momento : null;
}

export function precisaCopiar(objeto, { completa, desde }) {
  if (completa) return true;
  const momento = momentoDoObjeto(objeto);
  return momento === null || momento >= desde;
}

export function caminhoSeguro(base, ...partes) {
  const raiz = resolve(base);
  const alvo = resolve(raiz, ...partes);
  const relativo = relative(raiz, alvo);
  if (relativo === '' || relativo.startsWith('..') || relativo.split(sep).includes('..')) {
    throw new Error('nome de objeto fora da pasta da cópia');
  }
  return alvo;
}

export async function listarObjetos(cliente, bucket, prefixo = '') {
  const objetos = [];
  for (let deslocamento = 0; ; deslocamento += TAMANHO_DA_PAGINA) {
    const pagina = await cliente.listar(bucket, prefixo, deslocamento, TAMANHO_DA_PAGINA);
    for (const item of pagina) {
      const nome = prefixo ? `${prefixo}/${item.name}` : item.name;
      if (item.id === null || item.id === undefined) {
        objetos.push(...(await listarObjetos(cliente, bucket, nome)));
      } else {
        objetos.push({
          nome,
          tamanho: Number(item.metadata?.size ?? 0),
          atualizado_em: momentoDoObjeto(item)?.toISOString() ?? null,
          origem: item,
        });
      }
    }
    if (pagina.length < TAMANHO_DA_PAGINA) return objetos;
  }
}

export async function copiarStorage({ cliente, destino, agora = new Date(), completaPedida = false }) {
  const completa = copiaCompleta({ agora, pedida: completaPedida });
  const desde = inicioDaJanela(agora);
  const publicos = new Map((await cliente.listarBuckets()).map((bucket) => [bucket.id, bucket.public === true]));
  const buckets = [...publicos.keys()];
  if (buckets.length === 0) throw new Error('o Storage não devolveu nenhum bucket');
  const manifesto = { gerado_em: agora.toISOString(), completa, desde: completa ? null : desde.toISOString(), buckets: [] };
  const totais = { buckets: buckets.length, publicos: buckets.filter((bucket) => publicos.get(bucket)).length, objetos: 0, copiados: 0, bytes: 0 };
  mkdirSync(destino, { recursive: true });
  for (const bucket of buckets.sort()) {
    const objetos = await listarObjetos(cliente, bucket);
    const copiados = [];
    for (const objeto of objetos) {
      totais.objetos += 1;
      if (!precisaCopiar(objeto.origem, { completa, desde })) continue;
      const arquivo = caminhoSeguro(destino, 'objetos', bucket, objeto.nome);
      mkdirSync(dirname(arquivo), { recursive: true });
      const corpo = await cliente.baixar(bucket, objeto.nome);
      await pipeline(Readable.fromWeb(corpo), createWriteStream(arquivo, { mode: 0o600 }));
      copiados.push(objeto.nome);
      totais.copiados += 1;
      totais.bytes += objeto.tamanho;
    }
    manifesto.buckets.push({
      bucket,
      publico: publicos.get(bucket),
      objetos: objetos.map(({ nome, tamanho, atualizado_em }) => ({ nome, tamanho, atualizado_em })),
      copiados,
    });
  }
  writeFileSync(caminhoSeguro(destino, 'manifesto.json'), JSON.stringify(manifesto), { mode: 0o600 });
  return { completa, ...totais };
}

function codificarCaminho(caminho) {
  return caminho.split('/').map(encodeURIComponent).join('/');
}

export function clienteHttpDoStorage({ url, chave, buscar = fetch }) {
  const base = `${url.replace(/\/+$/, '')}/storage/v1`;
  const cabecalhos = { apikey: chave, Authorization: `Bearer ${chave}` };
  const exigir = async (resposta, acao) => {
    if (!resposta.ok) throw new Error(`Storage respondeu ${resposta.status} ao ${acao}`);
    return resposta;
  };
  return {
    async listarBuckets() {
      const resposta = await exigir(await buscar(`${base}/bucket`, { headers: cabecalhos }), 'listar os buckets');
      return resposta.json();
    },
    async listar(bucket, prefixo, deslocamento, limite) {
      const resposta = await exigir(
        await buscar(`${base}/object/list/${encodeURIComponent(bucket)}`, {
          method: 'POST',
          headers: { ...cabecalhos, 'Content-Type': 'application/json' },
          body: JSON.stringify({ prefix: prefixo, limit: limite, offset: deslocamento, sortBy: { column: 'name', order: 'asc' } }),
        }),
        'listar os objetos',
      );
      return resposta.json();
    },
    async baixar(bucket, nome) {
      const resposta = await exigir(
        await buscar(`${base}/object/authenticated/${encodeURIComponent(bucket)}/${codificarCaminho(nome)}`, {
          headers: cabecalhos,
        }),
        'baixar um objeto',
      );
      return resposta.body;
    },
  };
}

export function formatarTotais(totais) {
  const tipo = totais.completa ? 'completa' : 'incremental';
  return `cópia ${tipo} do Storage: ${totais.buckets} bucket(s), ${totais.publicos} público(s), ${totais.objetos} objeto(s) listado(s), ${totais.copiados} copiado(s), ${totais.bytes} bytes`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argumentos = process.argv.slice(2);
  const destino = argumentos.find((argumento) => !argumento.startsWith('--'));
  const ref = (process.env.SUPABASE_PROJECT_REF ?? '').trim();
  const chave = process.env.SUPABASE_SECRET_KEY ?? '';
  if (!destino || !/^[a-z0-9]{20}$/.test(ref) || chave === '') {
    console.error('uso: SUPABASE_PROJECT_REF=… SUPABASE_SECRET_KEY=… node copiar-storage.mjs <pasta> [--completa]');
    process.exit(2);
  }
  try {
    const totais = await copiarStorage({
      cliente: clienteHttpDoStorage({ url: `https://${ref}.supabase.co`, chave }),
      destino: resolve(destino),
      completaPedida: argumentos.includes('--completa'),
    });
    console.log(formatarTotais(totais));
  } catch (erro) {
    console.error(`ERRO na cópia do Storage: ${erro instanceof Error ? erro.message : 'erro desconhecido'}`);
    process.exit(1);
  }
}
