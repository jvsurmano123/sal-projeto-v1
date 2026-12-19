import { esquemaDoOpenApiDoBanco, type ChamarFuncaoDoBanco, type ConsultarDados } from '@central/contratos';
import { ErroInterno, falha, sucesso } from '@central/dominio';
import type { RespostaDoBanco } from '../agente.ts';
import type { AmbienteDoServidor } from './ambiente.ts';

const SCHEMA = 'central';
const STATUS_SEM_CONTEUDO = 204;
const TAMANHO_MAXIMO_DA_MENSAGEM = 400;

type Filtro = ConsultarDados['filtros'][number];

function semBarraNoFim(endereco: string): string {
  return endereco.replace(/\/+$/, '');
}

function entreAspas(valor: string | number): string {
  return `"${String(valor).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

function valorDoFiltro({ operador, valor }: Filtro): string {
  if (operador === 'in') return `in.(${(Array.isArray(valor) ? valor : [String(valor)]).map(entreAspas).join(',')})`;
  if (operador === 'is') return `is.${valor === null ? 'null' : String(valor)}`;
  return `${operador}.${Array.isArray(valor) ? valor.join(',') : String(valor)}`;
}

export function enderecoDaConsulta(urlDoSupabase: string, pedido: ConsultarDados): string {
  const parametros = new URLSearchParams({ select: pedido.colunas.replace(/\s+/g, '') });
  for (const filtro of pedido.filtros) parametros.append(filtro.coluna, valorDoFiltro(filtro));
  if (pedido.ordem !== undefined) {
    parametros.set('order', `${pedido.ordem.coluna}.${pedido.ordem.crescente ? 'asc' : 'desc'}`);
  }
  parametros.set('limit', String(pedido.limite));
  parametros.set('offset', String(pedido.deslocamento));
  return `${semBarraNoFim(urlDoSupabase)}/rest/v1/${pedido.tabela}?${parametros.toString()}`;
}

async function lerResposta(resposta: Response): Promise<RespostaDoBanco> {
  const texto = await resposta.text();
  if (!resposta.ok) {
    return falha({ status: resposta.status, mensagem: texto.slice(0, TAMANHO_MAXIMO_DA_MENSAGEM) });
  }
  if (resposta.status === STATUS_SEM_CONTEUDO || texto === '') return sucesso(null);
  try {
    return sucesso(JSON.parse(texto));
  } catch {
    return sucesso(texto);
  }
}

function cabecalhos(ambiente: Pick<AmbienteDoServidor, 'chaveAnonima'>, token: string): Record<string, string> {
  return { apikey: ambiente.chaveAnonima, authorization: `Bearer ${token}` };
}

async function lerOpenApiDoBanco(ambiente: AmbienteDoServidor, base: string) {
  const resposta = await fetch(`${base}/`, {
    headers: {
      ...cabecalhos({ chaveAnonima: ambiente.chaveDeServico }, ambiente.chaveDeServico),
      'accept-profile': SCHEMA,
    },
  });
  if (!resposta.ok) throw new ErroInterno(`falha ao ler a descrição do banco: ${String(resposta.status)}`);
  const lido = esquemaDoOpenApiDoBanco.safeParse(await resposta.json());
  if (!lido.success) throw new ErroInterno('descrição do banco fora do contrato');
  return lido.data;
}

export function criarBancoDoAgente(ambiente: AmbienteDoServidor) {
  const base = `${semBarraNoFim(ambiente.urlDoSupabase)}/rest/v1`;
  return {
    consultar: async (token: string, pedido: ConsultarDados) =>
      lerResposta(
        await fetch(enderecoDaConsulta(ambiente.urlDoSupabase, pedido), {
          headers: { ...cabecalhos(ambiente, token), 'accept-profile': SCHEMA },
        }),
      ),
    chamarFuncao: async (token: string, pedido: ChamarFuncaoDoBanco) =>
      lerResposta(
        await fetch(`${base}/rpc/${pedido.funcao}`, {
          method: 'POST',
          headers: { ...cabecalhos(ambiente, token), 'content-profile': SCHEMA, 'content-type': 'application/json' },
          body: JSON.stringify(pedido.argumentos),
        }),
      ),
    lerOpenApi: () => lerOpenApiDoBanco(ambiente, base),
  };
}
