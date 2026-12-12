import type { ContratoLido, FalhaDeConexao, LeitorDaGestao, Relogio, SugestaoParaAFazenda } from '@central/aplicacao';
import {
  esquemaDaLinhaDaAcao,
  esquemaDaLinhaDaEquipe,
  esquemaDaLinhaDaVisita,
  esquemaDaLinhaDoAlerta,
  esquemaDaLinhaDoComentario,
  esquemaDaLinhaDoContrato,
  esquemaDaLinhaDoContratoArquivo,
  esquemaDaLinhaDoContratoValor,
  esquemaDaLinhaDoPedido,
} from '@central/contratos';
import { contratoMensalidadeNoDia, falha, sucesso, TIPOS_DO_ALERTA, type Resultado } from '@central/dominio';
import { acoesDaHierarquia } from './acoesDaHierarquia.ts';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { pedidoDoEvento } from './lancamentosAguardando.ts';
import { falhaDaConsulta, type RespostaDaConsulta } from './respostaDaLeitura.ts';

type Esquema<T> = {
  readonly safeParse: (linha: unknown) => { readonly success: true; readonly data: T } | { readonly success: false };
};

type Linhas = RespostaDaConsulta<ReadonlyArray<unknown>>;

export function lerLinhas<T>(resposta: Linhas, esquema: Esquema<T>): Resultado<ReadonlyArray<T>, FalhaDeConexao> {
  if (resposta.error !== null) return falha(falhaDaConsulta(resposta.status));
  const lidas: T[] = [];
  for (const linha of resposta.data) {
    const lida = esquema.safeParse(linha);
    if (!lida.success) return falha({ codigo: 'falha_no_servidor' });
    lidas.push(lida.data);
  }
  return sucesso(lidas);
}

function tipoConhecido(linha: unknown): boolean {
  if (typeof linha !== 'object' || linha === null || !('tipo' in linha)) return true;
  return TIPOS_DO_ALERTA.some((tipo) => tipo === linha.tipo);
}

export function lerLinhasDosAlertas(resposta: Linhas) {
  if (resposta.error !== null) return lerLinhas(resposta, esquemaDaLinhaDoAlerta);
  return lerLinhas({ ...resposta, data: resposta.data.filter(tipoConhecido) }, esquemaDaLinhaDoAlerta);
}

type ValorDoContrato = {
  readonly contrato_id: string;
  readonly contrato_versao: number;
  readonly mensalidade: number;
  readonly vigente_desde: string | null;
};

const FUSO_DA_MAXIMA = 'America/Cuiaba';
const COLUNAS_DO_VALOR = 'contrato_id, contrato_versao, mensalidade, vigente_desde';
const COLUNAS_DO_ARQUIVO = 'id, contrato_id, cliente_id, caminho, sha256, bytes, enviado_por, enviado_em';

const TAMANHO_DO_DIA = 10;

function hojeNaMaxima(relogio: Relogio): string {
  const formato = new Intl.DateTimeFormat('sv-SE', { timeZone: FUSO_DA_MAXIMA });
  return formato.format(relogio.agora()).slice(0, TAMANHO_DO_DIA);
}

export function contratosComValor(
  contratos: ReadonlyArray<Omit<ContratoLido, 'mensalidade'>>,
  valores: ReadonlyArray<ValorDoContrato>,
  hoje: string,
): ReadonlyArray<ContratoLido> {
  return contratos.map((contrato) => {
    const doContrato = valores
      .filter((valor) => valor.contrato_id === contrato.id)
      .map((valor) => ({
        versao: valor.contrato_versao,
        mensalidade: valor.mensalidade,
        vigenteDesde: valor.vigente_desde,
      }));
    const dia = hoje < contrato.inicio ? contrato.inicio : hoje;
    return { ...contrato, mensalidade: contratoMensalidadeNoDia(doContrato, dia) };
  });
}

function lerHistoricoDoContrato(cliente: ClienteSupabase): NonNullable<LeitorDaGestao['lerHistoricoDoContrato']> {
  return async (contratoId) => {
    const [valores, arquivos] = await Promise.all([
      cliente.from('contrato_valor').select(COLUNAS_DO_VALOR).eq('contrato_id', contratoId).order('contrato_versao'),
      cliente
        .from('contrato_arquivo')
        .select(COLUNAS_DO_ARQUIVO)
        .eq('contrato_id', contratoId)
        .order('enviado_em', { ascending: false }),
    ]);
    const lidos = lerLinhas(valores, esquemaDaLinhaDoContratoValor);
    if (!lidos.ok) return lidos;
    const lidosDosArquivos = lerLinhas(arquivos, esquemaDaLinhaDoContratoArquivo);
    if (!lidosDosArquivos.ok) return lidosDosArquivos;
    return sucesso({
      valores: lidos.valor.map(({ versao, mensalidade, vigenteDesde }) => ({ versao, mensalidade, vigenteDesde })),
      arquivos: lidosDosArquivos.valor.map(({ id, contratoId: doContrato, caminho, bytes, enviadoEm }) => ({
        id,
        contratoId: doContrato,
        caminho,
        bytes,
        enviadoEm,
      })),
    });
  };
}

type DaAgenda = 'lerAcoes' | 'lerAlertas' | 'lerVisitas' | 'lerVisita' | 'lerComentarios';

async function recorteDaHierarquia<Acao extends { readonly responsavelId: string }>(
  cliente: ClienteSupabase,
  fazendaId: string,
  acoes: ReadonlyArray<Acao>,
): Promise<Resultado<ReadonlyArray<Acao>, FalhaDeConexao>> {
  const sessao = await cliente.auth.getUser();
  if (sessao.error !== null) return falha({ codigo: 'falha_no_servidor' });
  const usuarioId = sessao.data.user.id;
  const [vinculo, equipe] = await Promise.all([
    cliente
      .from('vinculo_fazenda')
      .select('papel_vinculo')
      .eq('usuario_id', usuarioId)
      .eq('fazenda_id', fazendaId)
      .maybeSingle(),
    cliente.from('usuario_fazenda').select().eq('fazenda_id', fazendaId),
  ]);
  if (vinculo.error !== null) return falha(falhaDaConsulta(vinculo.status));
  if (equipe.error !== null) return falha(falhaDaConsulta(equipe.status));
  const membros = lerLinhas(equipe, esquemaDaLinhaDaEquipe);
  if (!membros.ok) return membros;
  return sucesso(
    acoesDaHierarquia(acoes, {
      usuarioId,
      papelDoVinculo: vinculo.data === null ? null : vinculo.data.papel_vinculo,
      equipe: membros.valor,
    }),
  );
}

function leiturasDaAgenda(cliente: ClienteSupabase): Pick<LeitorDaGestao, DaAgenda> {
  return {
    lerAcoes: async ({ fazendaId }) => {
      const consulta = cliente.from('acao_do_plano').select().order('prazo');
      const lidas = lerLinhas(
        await (fazendaId === null ? consulta : consulta.eq('fazenda_id', fazendaId)),
        esquemaDaLinhaDaAcao,
      );
      if (!lidas.ok || fazendaId === null) return lidas;
      return recorteDaHierarquia(cliente, fazendaId, lidas.valor);
    },
    lerAlertas: async () =>
      lerLinhasDosAlertas(await cliente.from('alerta_da_fazenda').select().order('aberto_em', { ascending: false })),
    lerVisitas: async ({ inicio, fim }) =>
      lerLinhas(
        await cliente.from('visita').select().gte('dia', inicio).lte('dia', fim).order('dia').order('hora'),
        esquemaDaLinhaDaVisita,
      ),
    lerVisita: async (id) => {
      const lidas = lerLinhas(await cliente.from('visita').select().eq('id', id), esquemaDaLinhaDaVisita);
      return lidas.ok ? sucesso(lidas.valor[0] ?? null) : lidas;
    },
    lerComentarios: async (acaoId) =>
      lerLinhas(
        await cliente.from('acao_comentario').select().eq('acao_id', acaoId).order('criado_em'),
        esquemaDaLinhaDoComentario,
      ),
  };
}

type LinhaDaSugestaoParaAFazenda = {
  readonly id: string;
  readonly titulo: string;
  readonly descricao: string;
  readonly sugestao: string;
  readonly situacao: string;
  readonly sugerido_por: string | null;
  readonly decidido_por: string | null;
  readonly decidido_em: string | null;
  readonly motivo: string | null;
};

export function sugestaoParaAFazenda(linha: LinhaDaSugestaoParaAFazenda): SugestaoParaAFazenda[] {
  const situacao = linha.situacao;
  if (situacao !== 'sugerida' && situacao !== 'aceita' && situacao !== 'recusada') return [];
  return [
    {
      id: linha.id,
      titulo: linha.titulo,
      descricao: linha.descricao,
      sugestao: linha.sugestao,
      situacao,
      sugeridoPor: linha.sugerido_por,
      decididoPor: linha.decidido_por,
      decididoEm: linha.decidido_em,
      motivo: linha.motivo,
    },
  ];
}

function leiturasDaFazenda(cliente: ClienteSupabase): Omit<LeitorDaGestao, DaAgenda | 'lerContratos'> {
  return {
    lerPedidos: async (fazendaId) =>
      lerLinhas(
        await cliente
          .from('pedido_de_aprovacao')
          .select()
          .eq('fazenda_id', fazendaId)
          .order('solicitado_em', { ascending: false }),
        esquemaDaLinhaDoPedido,
      ),
    lerLancamentosAguardando: async (fazendaId) => {
      const resposta = await cliente
        .from('evento')
        .select('id, tipo, dia_fato, registrado_em, autor_id, payload')
        .eq('fazenda_id', fazendaId)
        .eq('situacao', 'aguardando_aprovacao')
        .order('registrado_em');
      if (resposta.error !== null) return falha(falhaDaConsulta(resposta.status));
      return sucesso(
        resposta.data.flatMap((evento) => {
          const pedido = pedidoDoEvento(evento, fazendaId);
          return pedido === undefined ? [] : [pedido];
        }),
      );
    },
    lerSugestoesDaFazenda: async (fazendaId) => {
      const resposta = await cliente
        .from('sugestao_de_correcao')
        .select('id, titulo, descricao, sugestao, situacao, sugerido_por, decidido_por, decidido_em, motivo')
        .eq('fazenda_id', fazendaId)
        .in('situacao', ['sugerida', 'aceita', 'recusada'])
        .order('criado_em', { ascending: false });
      if (resposta.error !== null) return falha(falhaDaConsulta(resposta.status));
      return sucesso(resposta.data.flatMap(sugestaoParaAFazenda));
    },
    lerEquipe: async (fazendaId) =>
      lerLinhas(await cliente.from('usuario_fazenda').select().eq('fazenda_id', fazendaId), esquemaDaLinhaDaEquipe),
    lerNomes: async (fazendaId) => {
      const resposta = await cliente.rpc('pessoas_da_fazenda', { p_fazenda_id: fazendaId });
      if (resposta.error !== null) return falha(falhaDaConsulta(resposta.status));
      return sucesso(resposta.data.map(({ usuario_id, nome, papel }) => ({ usuarioId: usuario_id, nome, papel })));
    },
    lerRetiros: async (fazendaId) => {
      const resposta = await cliente.from('retiro').select('id, nome').eq('fazenda_id', fazendaId).order('nome');
      return resposta.error === null ? sucesso(resposta.data) : falha(falhaDaConsulta(resposta.status));
    },
  };
}

export function criarLeitorDaGestaoSupabase(cliente: ClienteSupabase, relogio: Relogio): LeitorDaGestao {
  return {
    ...leiturasDaAgenda(cliente),
    ...leiturasDaFazenda(cliente),
    lerContratos: async () => {
      const [contratos, valores] = await Promise.all([
        cliente.from('contrato').select().order('fim'),
        cliente.from('contrato_valor').select(COLUNAS_DO_VALOR),
      ]);
      const lidos = lerLinhas(contratos, esquemaDaLinhaDoContrato);
      if (!lidos.ok) return lidos;
      if (valores.error !== null) return falha(falhaDaConsulta(valores.status));
      return sucesso(contratosComValor(lidos.valor, valores.data, hojeNaMaxima(relogio)));
    },
    lerHistoricoDoContrato: lerHistoricoDoContrato(cliente),
  };
}
