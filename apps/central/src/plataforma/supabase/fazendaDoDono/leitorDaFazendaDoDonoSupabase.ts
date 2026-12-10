import type { Relogio } from '@central/aplicacao';
import { falha, sucesso, type Resultado } from '@central/dominio';
import type {
  ErroDeExemplo,
  ExemplosDaFazenda,
  LidoDaFazenda,
} from '../../../funcionalidades/fazenda-do-dono/portas.ts';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { chamarFuncao } from '../nucleo/chamarFuncao.ts';
import { criarLeitorDaProjecaoDeInsumos } from '../nucleo/leitorDaProjecao.ts';
import { criarLeitorDosSaldos } from '../nucleo/leitorDosSaldos.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { avaliacaoELinkDaFazenda } from './avaliacaoDaFazenda.ts';
import { avisosDaFazenda } from './avisosDaFazenda.ts';
import { lerAjustes, lerPreferencias, salvarAjustes } from './configuracaoDaFazenda.ts';
import { lerLinhasDasEntregas, linhasDa, lerFuso } from './consultasDaFazenda.ts';
import { distribuicoesDaFazenda } from './distribuicoesDaFazenda.ts';
import { documentosDaFazenda } from './documentosDaFazenda.ts';
import { entregasDaFazenda } from './entregasDaFazenda.ts';
import { estoqueDaFazenda } from './estoqueDaFazenda.ts';
import { lerExtratoDaFazenda } from './extratoDaFazenda.ts';
import { diaNoFuso } from './formatos.ts';
import { lerLinhaDoTempo } from './leituraDaLinhaDoTempo.ts';
import { lerLinhasDasDistribuicoes, lerLinhasDasRevisoes } from './leiturasDoCampo.ts';
import { lerInicioDaFazenda } from './inicioDaFazenda.ts';
import { criarLeitorDoPbc } from '../nucleo/leitorDoPbc.ts';
import { revisoesDaFazenda } from './revisoesDaFazenda.ts';
import { criarLeitorDoRebanhoDaFazenda } from './rebanhoDaFazenda.ts';
import { criarLeitorDaPastagemDaFazenda } from './pastagemDaFazenda.ts';
import { criarLeitorDaNutricaoDaFazenda } from './nutricaoDaFazenda.ts';
import { criarLeitorDoPlanoTaticoDaFazenda } from './planoTaticoDaFazenda.ts';
import { criarLeitorDaBuscaDaFazenda } from './buscaDaFazenda.ts';

export type LeitoresDaFazendaDoDono = Pick<
  ExemplosDaFazenda,
  | 'lerInicio'
  | 'lerRebanho'
  | 'lerPastagem'
  | 'lerNutricao'
  | 'lerPlanoTatico'
  | 'lerBusca'
  | 'lerEntregas'
  | 'lerRevisoes'
  | 'lerEstoque'
  | 'lerDocumentos'
  | 'lerExtratoDeDespesas'
  | 'lerLinhaDoTempo'
  | 'lerDistribuicoes'
  | 'lerAvisos'
  | 'lerAjustes'
  | 'lerPreferencias'
  | 'marcarEntregaLida'
  | 'decidirRevisao'
  | 'salvarAjustes'
  | 'lerEventosParaAvaliar'
  | 'responderNotaRapida'
  | 'gerarLinkDaEntrega'
>;

function doBanco<T>(conteudo: T): Resultado<LidoDaFazenda<T>, ErroDeExemplo> {
  return sucesso({ origem: 'banco', conteudo });
}

async function confereOPbc(cliente: ClienteSupabase, fazendaId: string): Promise<Resultado<true, ErroDeExemplo>> {
  const resposta = await cliente.rpc('ve_pbc_e_entregas', { p_fazenda_id: fazendaId });
  if (resposta.error !== null) return falha(falhaDaConsulta(resposta.status));
  return resposta.data ? sucesso(true) : falha({ codigo: 'sem_permissao' });
}

async function lerEntregasDoBanco(cliente: ClienteSupabase, fazendaId: string) {
  const linhas = await lerLinhasDasEntregas(cliente, fazendaId);
  return linhas.ok ? sucesso(entregasDaFazenda(linhas.valor)) : linhas;
}

async function lerEntregas(cliente: ClienteSupabase, fazendaId: string) {
  const permitido = await confereOPbc(cliente, fazendaId);
  if (!permitido.ok) return permitido;
  return lerEntregasDoBanco(cliente, fazendaId);
}

async function lerRevisoes(cliente: ClienteSupabase, fazendaId: string) {
  const linhas = await lerLinhasDasRevisoes(cliente, fazendaId);
  return linhas.ok ? sucesso(revisoesDaFazenda(linhas.valor)) : linhas;
}

async function lerDocumentos(cliente: ClienteSupabase, fazendaId: string, agora: number) {
  const permitido = await confereOPbc(cliente, fazendaId);
  if (!permitido.ok) return permitido;
  const [fuso, documentos] = await Promise.all([
    lerFuso(cliente, fazendaId),
    cliente
      .from('documento')
      .select(
        'id, tipo, ano, versao_publicada_id, documento_versao!documento_versao_publicada_id_fk(numero, vigente_desde)',
      )
      .eq('fazenda_id', fazendaId)
      .eq('estado', 'publicado'),
  ]);
  if (!fuso.ok) return fuso;
  const lidos = linhasDa(documentos);
  if (!lidos.ok) return lidos;
  const linhas = lidos.valor.map(({ documento_versao, ...documento }) => ({
    ...documento,
    numero: documento_versao?.numero ?? null,
    vigente_desde: documento_versao?.vigente_desde ?? null,
  }));
  return sucesso(documentosDaFazenda(linhas, diaNoFuso(agora, fuso.valor)));
}

async function lerAvisos(cliente: ClienteSupabase, fazendaId: string, agora: number) {
  const [fuso, entregas, revisoes, pedidos, eventos, acoes] = await Promise.all([
    lerFuso(cliente, fazendaId),
    lerEntregasDoBanco(cliente, fazendaId),
    lerRevisoes(cliente, fazendaId),
    cliente.from('pedido_de_aprovacao').select('id').eq('fazenda_id', fazendaId).eq('situacao', 'pendente'),
    cliente.from('evento').select('id').eq('fazenda_id', fazendaId).eq('situacao', 'aguardando_aprovacao'),
    cliente.from('acao_do_plano').select('id, titulo, prazo, situacao').eq('fazenda_id', fazendaId),
  ]);
  if (!fuso.ok) return fuso;
  if (!entregas.ok) return entregas;
  if (!revisoes.ok) return revisoes;
  const a = linhasDa(acoes);
  if (!a.ok) return a;
  const aprovacoes = (pedidos.data?.length ?? 0) + (eventos.data?.length ?? 0);
  const hoje = diaNoFuso(agora, fuso.valor);
  return sucesso(
    avisosDaFazenda({
      hoje,
      entregas: entregas.valor,
      revisoes: revisoes.valor,
      acoes: a.valor,
      aprovacoesPendentes: aprovacoes,
    }),
  );
}

function comOrigem<T>(ler: (fazendaId: string) => Promise<Resultado<T, ErroDeExemplo>>) {
  return async (fazendaId: string): Promise<Resultado<LidoDaFazenda<T>, ErroDeExemplo>> => {
    const lido = await ler(fazendaId);
    return lido.ok ? doBanco(lido.valor) : falha(lido.erro);
  };
}

function comandos(
  cliente: ClienteSupabase,
): Pick<LeitoresDaFazendaDoDono, 'marcarEntregaLida' | 'decidirRevisao' | 'salvarAjustes'> {
  return {
    salvarAjustes: (pedido) => salvarAjustes(cliente, pedido),
    marcarEntregaLida: async (entregaId) => {
      const resposta = await cliente.rpc('marcar_entrega_lida', { p_entrega_id: entregaId });
      return resposta.error === null ? sucesso('gravado') : falha({ codigo: 'falha_no_servidor' });
    },
    decidirRevisao: async ({ fazendaId, eventoId, decisao }) => {
      const feito = await chamarFuncao(cliente, 'decidir-lancamento', { fazendaId, eventoId, decisao, motivo: null });
      return feito.ok ? sucesso('gravado') : feito;
    },
  };
}

export function criarLeitorDaFazendaDoDonoSupabase(
  cliente: ClienteSupabase,
  relogio: Relogio,
  urlDoSupabase: string,
): LeitoresDaFazendaDoDono {
  const saldos = criarLeitorDosSaldos(cliente, relogio);
  const projecao = criarLeitorDaProjecaoDeInsumos({ cliente, relogio });
  const pbc = criarLeitorDoPbc({ cliente, relogio });
  return {
    lerRebanho: comOrigem(criarLeitorDoRebanhoDaFazenda(cliente, relogio)),
    lerPastagem: comOrigem(criarLeitorDaPastagemDaFazenda(cliente, relogio)),
    lerNutricao: comOrigem(criarLeitorDaNutricaoDaFazenda(cliente, relogio)),
    lerPlanoTatico: comOrigem(criarLeitorDoPlanoTaticoDaFazenda(cliente, relogio)),
    lerBusca: comOrigem(criarLeitorDaBuscaDaFazenda(cliente)),
    lerInicio: comOrigem(async (fazendaId) => {
      const permitido = await confereOPbc(cliente, fazendaId);
      if (!permitido.ok) return permitido;
      return lerInicioDaFazenda({
        cliente,
        fazendaId,
        agora: relogio.agora(),
        pbc: async () => {
          const lido = await pbc(fazendaId);
          return lido.ok ? sucesso(lido.valor.conteudo) : falha(lido.erro);
        },
      });
    }),
    lerEntregas: comOrigem((fazendaId) => lerEntregas(cliente, fazendaId)),
    lerRevisoes: comOrigem((fazendaId) => lerRevisoes(cliente, fazendaId)),
    lerEstoque: comOrigem(async (fazendaId) => {
      const [lido, projetado] = await Promise.all([saldos(fazendaId), projecao(fazendaId)]);
      if (!lido.ok) return lido;
      return projetado.ok ? sucesso(estoqueDaFazenda(lido.valor.conteudo, projetado.valor)) : projetado;
    }),
    lerDocumentos: comOrigem((fazendaId) => lerDocumentos(cliente, fazendaId, relogio.agora())),
    lerExtratoDeDespesas: async (fazendaId, competencia) => {
      const lido = await lerExtratoDaFazenda(cliente, fazendaId, competencia);
      return lido.ok ? doBanco(lido.valor) : falha(lido.erro);
    },
    lerLinhaDoTempo: comOrigem((fazendaId) => lerLinhaDoTempo(cliente, fazendaId)),
    lerDistribuicoes: comOrigem(async (fazendaId) => {
      const linhas = await lerLinhasDasDistribuicoes(cliente, fazendaId, relogio.agora());
      return linhas.ok ? sucesso(distribuicoesDaFazenda(linhas.valor)) : linhas;
    }),
    lerAvisos: comOrigem((fazendaId) => lerAvisos(cliente, fazendaId, relogio.agora())),
    lerAjustes: comOrigem((fazendaId) => lerAjustes(cliente, fazendaId)),
    lerPreferencias: comOrigem(() => lerPreferencias(cliente)),
    ...comandos(cliente),
    ...avaliacaoELinkDaFazenda(cliente, urlDoSupabase),
  };
}

export function fazendaDoDonoReal(
  nucleo: 'ligada' | 'desligada',
  ligacao: { readonly cliente: ClienteSupabase; readonly relogio: Relogio; readonly urlDoSupabase: string },
): { readonly fazendaDoDono?: LeitoresDaFazendaDoDono } {
  if (nucleo === 'desligada') return {};
  return {
    fazendaDoDono: criarLeitorDaFazendaDoDonoSupabase(ligacao.cliente, ligacao.relogio, ligacao.urlDoSupabase),
  };
}
