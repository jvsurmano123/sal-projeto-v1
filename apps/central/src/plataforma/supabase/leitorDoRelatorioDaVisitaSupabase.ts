import type { FalhaDeConexao, LeitorDoRelatorioDaVisita } from '@central/aplicacao';
import {
  esquemaDasFontesDoRelatorio,
  esquemaDoPreparoDaVisita,
  esquemaDosRoteirosPublicados,
} from '@central/contratos';
import {
  comPerguntasEscritas,
  falha,
  montarPreparo,
  sucesso,
  type RelatorioLido,
  type Resultado,
  type RoteiroPublicado,
  type VersaoDoRoteiro,
} from '@central/dominio';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { lerEntregasDasVisitas, lerVisitasSemRelatorio } from './entregasDasVisitasSupabase.ts';
import { falhaDaConsulta } from './respostaDaLeitura.ts';

const BUCKET_DAS_FOTOS = 'campo-fotos';
const VALIDADE_DO_ENDERECO_EM_SEGUNDOS = 3600;
const FUNCAO_INEXISTENTE = 'PGRST202';

type RespostaDaFuncaoNova = {
  readonly data: unknown;
  readonly error: { readonly code: string } | null;
  readonly status: number;
};

type ClienteDasFuncoesNovas = {
  rpc(nome: string, argumentos: Readonly<Record<string, string>>): PromiseLike<RespostaDaFuncaoNova>;
};

type LeituraNova = Resultado<unknown, FalhaDeConexao | { readonly codigo: 'funcao_inexistente' }>;

async function lerFuncaoNova(
  cliente: ClienteDasFuncoesNovas,
  nome: string,
  argumentos: Readonly<Record<string, string>>,
): Promise<LeituraNova> {
  const { data: lido, error: erro, status } = await cliente.rpc(nome, argumentos);
  if (erro === null) return sucesso(lido);
  return falha(erro.code === FUNCAO_INEXISTENTE ? { codigo: 'funcao_inexistente' } : falhaDaConsulta(status));
}

function versaoComPerguntas({ versaoId, valeDesde, conteudo }: RoteiroPublicado): VersaoDoRoteiro {
  const perguntas = conteudo.secoes.flatMap(({ itens }) => itens.map(({ id, pergunta }) => [id, pergunta] as const));
  return { versaoId, valeDesde, perguntas: new Map(perguntas) };
}

function roteirosDe(cru: unknown): ReadonlyArray<RoteiroPublicado> {
  if (typeof cru !== 'object' || cru === null || !('roteiros' in cru)) return [];
  const lidos = esquemaDosRoteirosPublicados.safeParse(cru.roteiros);
  return lidos.success ? lidos.data : [];
}

export function relatorioLidoDaFuncao(cru: unknown): Resultado<RelatorioLido | null, FalhaDeConexao> {
  if (cru === null || cru === undefined) return sucesso(null);
  const lidas = esquemaDasFontesDoRelatorio.safeParse(cru);
  if (!lidas.success) return falha({ codigo: 'falha_no_servidor' });
  const { fontes, entregas } = lidas.data;
  const { visita } = fontes;
  const versoes = roteirosDe(cru).map(versaoComPerguntas);
  const roteiro = comPerguntasEscritas(visita.roteiro, versoes, visita.roteiroVersaoId ?? null);
  return sucesso({ fontes: { ...fontes, visita: { ...visita, roteiro } }, entregas });
}

async function lerRoteirosPublicados(
  cliente: ClienteSupabase,
): Promise<Resultado<ReadonlyArray<RoteiroPublicado>, FalhaDeConexao>> {
  const [versoes, documentos] = await Promise.all([
    cliente
      .from('padrao_versao')
      .select('id, numero, publicado_em, vigente_desde')
      .eq('tipo', 'roteiro_visita')
      .eq('estado', 'publicada'),
    cliente.from('padrao_documento').select('padrao_versao_id, conteudo').eq('padrao_tipo', 'roteiro_visita'),
  ]);
  if (versoes.error !== null) return falha(falhaDaConsulta(versoes.status));
  if (documentos.error !== null) return falha(falhaDaConsulta(documentos.status));
  const linhas = versoes.data.map((versao) => ({
    versaoId: versao.id,
    numero: versao.numero,
    publicadoEm: versao.publicado_em,
    vigenteDesde: versao.vigente_desde,
    conteudo: documentos.data.find(({ padrao_versao_id }) => padrao_versao_id === versao.id)?.conteudo,
  }));
  return sucesso(esquemaDosRoteirosPublicados.parse(linhas));
}

export function criarLeitorDoRelatorioDaVisitaSupabase(cliente: ClienteSupabase): LeitorDoRelatorioDaVisita {
  return {
    lerRelatorioDaVisita: async (visitaId) => {
      const lido = await lerFuncaoNova(cliente, 'fontes_do_relatorio_da_visita', { p_visita_id: visitaId });
      if (lido.ok) return relatorioLidoDaFuncao(lido.valor);
      return lido.erro.codigo === 'funcao_inexistente' ? sucesso(null) : falha(lido.erro);
    },
    lerPreparoDaVisita: async ({ fazendaId, visitaId }) => {
      const lido = await lerFuncaoNova(cliente, 'preparo_da_visita', {
        p_fazenda_id: fazendaId,
        ...(visitaId === undefined ? {} : { p_visita_id: visitaId }),
      });
      if (!lido.ok) {
        return falha(lido.erro.codigo === 'funcao_inexistente' ? { codigo: 'falha_no_servidor' } : lido.erro);
      }
      const preparo = esquemaDoPreparoDaVisita.safeParse(lido.valor);
      return preparo.success ? sucesso(montarPreparo(preparo.data)) : falha({ codigo: 'falha_no_servidor' });
    },
    lerRoteirosPublicados: () => lerRoteirosPublicados(cliente),
    lerEntregasDasVisitas: (fazendaId) => lerEntregasDasVisitas(cliente, fazendaId),
    lerVisitasSemRelatorio: () => lerVisitasSemRelatorio(cliente),
    abrirFotosDaVisita: async (caminhos) => {
      if (caminhos.length === 0) return sucesso([]);
      const { data: assinados, error: erro } = await cliente.storage
        .from(BUCKET_DAS_FOTOS)
        .createSignedUrls([...caminhos], VALIDADE_DO_ENDERECO_EM_SEGUNDOS);
      if (erro !== null) return falha({ codigo: 'falha_no_servidor' });
      return sucesso(
        assinados.flatMap(({ path: caminho, signedUrl: endereco, error: recusado }) =>
          caminho === null || recusado !== null || endereco === '' ? [] : [{ caminho, endereco }],
        ),
      );
    },
  };
}
