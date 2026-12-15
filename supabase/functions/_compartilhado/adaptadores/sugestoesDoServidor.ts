import type {
  FalhaDaGravacaoDaSugestao,
  RepositorioDasSugestoes,
  SugestaoGravada,
  SugestaoParaDecidir,
} from '@central/aplicacao';
import { falha, sucesso, type Resultado } from '@central/dominio';
import { z } from 'zod';
import type { ServidorDasSugestoes } from '../sugestoes.ts';
import { ligarSugestoes } from '../sugestoes.ts';
import { lerAmbienteDoServidor, type AmbienteDoServidor } from './ambiente.ts';
import { criarClienteDoServidor, type ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';
import { geradorDeIdDoServidor } from './ids.ts';
import { criarLeitorDoUsuarioSupabase } from './leitorDoUsuarioSupabase.ts';
import { relogioDoServidor } from './relogio.ts';
import {
  COLUNAS_DO_EVENTO,
  criarRepositorioDosLancamentosSupabase,
  lancamentoDaLinha,
} from './repositorioDosLancamentosSupabase.ts';

const SEM_PERMISSAO = '42501';
const RECUSAS_DO_BANCO = new Set(['23514', 'P0002', '23503']);
const JA_ABERTA = '23505';

const situacaoDaSugestao = z.enum(['aberta', 'sugerida', 'descartada', 'aceita', 'recusada']);

const linhaDaSugestao = z.object({
  id: z.string(),
  fazenda_id: z.string(),
  regra: z.string(),
  situacao: situacaoDaSugestao,
  sacos_sugeridos: z.number().nullable(),
  evento_id: z.string().nullable(),
});

const sugestaoGravada = z.object({ id: z.string(), versao: z.number() });

const respostaDaDecisao = z.union([
  z.object({ situacao: z.literal('refazer') }),
  z.object({ situacao: z.enum(['aceita', 'recusada']), id: z.string(), versao: z.number() }),
]);

const JA_DECIDIDA = /^(sugestao_ja_decidida|sugestao_ja_tratada):/;

type ErroDaRpc = { readonly code?: string; readonly message?: string };

type CodigoDaRecusa = 'sem_permissao' | 'sugestao_ja_aberta' | 'sugestao_ja_decidida' | 'sugestao_recusada_pelo_banco';

function codigoDaRecusa(erro: ErroDaRpc): CodigoDaRecusa | null {
  if (erro.code === SEM_PERMISSAO) return 'sem_permissao';
  if (erro.code === JA_ABERTA) return 'sugestao_ja_aberta';
  if (JA_DECIDIDA.test(erro.message ?? '')) return 'sugestao_ja_decidida';
  if (erro.code !== undefined && RECUSAS_DO_BANCO.has(erro.code)) return 'sugestao_recusada_pelo_banco';
  return null;
}

function falhaDaRpc(erro: ErroDaRpc | null, status: number): FalhaDaGravacaoDaSugestao {
  const codigo = erro === null ? null : codigoDaRecusa(erro);
  return codigo === null ? falhaDoSupabase(status) : { codigo };
}

function lancamentoOuNada(linha: unknown) {
  try {
    return lancamentoDaLinha(linha);
  } catch {
    return null;
  }
}

const sacosDaCorrecao = z.object({ payload: z.object({ sacos: z.number() }) });

async function lerSacosVigentes(cliente: ClienteDoServidor, fazendaId: string, eventoId: string | null) {
  if (eventoId === null) return sucesso(null);
  const correcao = await cliente
    .from('evento')
    .select('payload')
    .eq('fazenda_id', fazendaId)
    .eq('corrige_evento_id', eventoId)
    .eq('tipo', 'correcao')
    .eq('situacao', 'aceito')
    .order('sincronizado_em', { ascending: false })
    .order('id', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (correcao.error !== null) return falha(falhaDoSupabase(correcao.status));
  const lida = sacosDaCorrecao.safeParse(correcao.data);
  return sucesso(lida.success ? lida.data.payload.sacos : null);
}

async function lerLancamento(cliente: ClienteDoServidor, fazendaId: string, eventoId: string | null) {
  const vazio = { lancamento: null, situacaoDoLancamento: null };
  if (eventoId === null) return sucesso(vazio);
  const evento = await cliente
    .from('evento')
    .select(COLUNAS_DO_EVENTO)
    .eq('fazenda_id', fazendaId)
    .eq('id', eventoId)
    .maybeSingle();
  if (evento.error !== null) return falha(falhaDoSupabase(evento.status));
  const lido = evento.data === null ? null : lancamentoOuNada(evento.data);
  return sucesso(lido === null ? vazio : { lancamento: lido.lancamento, situacaoDoLancamento: lido.situacao });
}

function lerParaDecidir(cliente: ClienteDoServidor): RepositorioDasSugestoes['lerParaDecidir'] {
  return async (fazendaId, sugestaoId) => {
    const lida = await cliente
      .from('sugestao_de_correcao')
      .select('id, fazenda_id, regra, situacao, sacos_sugeridos, evento_id')
      .eq('fazenda_id', fazendaId)
      .eq('id', sugestaoId)
      .maybeSingle();
    if (lida.error !== null) return falha(falhaDoSupabase(lida.status));
    if (lida.data === null) return sucesso(null);
    const linha = linhaDaSugestao.parse(lida.data);
    const [lancamento, vigentes] = await Promise.all([
      lerLancamento(cliente, fazendaId, linha.evento_id),
      lerSacosVigentes(cliente, fazendaId, linha.evento_id),
    ]);
    if (!lancamento.ok) return lancamento;
    if (!vigentes.ok) return vigentes;
    const sugestao: SugestaoParaDecidir = {
      id: linha.id,
      fazendaId: linha.fazenda_id,
      regra: linha.regra,
      situacao: linha.situacao,
      sacosSugeridos: linha.sacos_sugeridos,
      sacosVigentes: vigentes.valor,
      ...lancamento.valor,
    };
    return sucesso(sugestao);
  };
}

function emJson(valor: unknown) {
  return z.json().parse(JSON.parse(JSON.stringify(valor)));
}

function decidir(cliente: ClienteDoServidor): RepositorioDasSugestoes['decidir'] {
  return async (decisao) => {
    const { data, error, status } = await cliente.rpc('decidir_sugestao_pela_fazenda', {
      p_fazenda_id: decisao.fazendaId,
      p_sugestao_id: decisao.sugestaoId,
      p_decisao: decisao.decisao,
      p_motivo: decisao.motivo ?? '',
      p_autor_id: decisao.autorId,
      p_correcao_id: decisao.correcaoId,
      p_efeitos: emJson(decisao.efeitos ?? {}),
      p_agregados: [...decisao.agregados],
      p_sequencia: decisao.sequencia,
      p_decidido_em: decisao.decididoEm,
    });
    if (error !== null) return falha(falhaDaRpc(error, status));
    const resposta = respostaDaDecisao.parse(data);
    if (resposta.situacao === 'refazer') return sucesso('refazer');
    return sucesso({ id: resposta.id, versao: resposta.versao });
  };
}

function gravada(resposta: {
  readonly data: unknown;
  readonly error: { readonly code?: string; readonly message?: string } | null;
  readonly status: number;
}): Resultado<SugestaoGravada, FalhaDaGravacaoDaSugestao> {
  if (resposta.error !== null) return falha(falhaDaRpc(resposta.error, resposta.status));
  const lida = sugestaoGravada.parse(resposta.data);
  return sucesso({ id: lida.id, versao: lida.versao });
}

function enviarDoConsultor(cliente: ClienteDoServidor): RepositorioDasSugestoes['enviarDoConsultor'] {
  return async (envio) =>
    gravada(
      await cliente.rpc('enviar_sugestao_do_consultor', {
        p_fazenda_id: envio.fazendaId,
        p_autor_id: envio.autorId,
        ...(envio.sugestaoId === null ? {} : { p_sugestao_id: envio.sugestaoId }),
        ...(envio.eventoId === null ? {} : { p_evento_id: envio.eventoId }),
        ...(envio.sacos === null ? {} : { p_sacos: envio.sacos }),
        ...(envio.motivo === null ? {} : { p_motivo: envio.motivo }),
      }),
    );
}

function descartar(cliente: ClienteDoServidor): RepositorioDasSugestoes['descartar'] {
  return async (descarte) =>
    gravada(
      await cliente.rpc('descartar_marca_do_consultor', {
        p_fazenda_id: descarte.fazendaId,
        p_sugestao_id: descarte.sugestaoId,
        p_motivo: descarte.motivo,
        p_autor_id: descarte.autorId,
      }),
    );
}

function marcar(cliente: ClienteDoServidor): RepositorioDasSugestoes['marcar'] {
  return async (marca) => {
    const { data, error, status } = await cliente.rpc('marcar_suspeita_do_lancamento', {
      p_fazenda_id: marca.fazendaId,
      p_evento_id: marca.eventoId,
      p_regra: marca.regra,
      p_titulo: marca.titulo,
      p_descricao: marca.descricao,
      p_destaque: marca.destaque,
      p_sugestao: marca.sugestao,
    });
    return error === null ? sucesso(data) : falha(falhaDoSupabase(status));
  };
}

export function criarRepositorioDasSugestoesSupabase(cliente: ClienteDoServidor): RepositorioDasSugestoes {
  return {
    lerParaDecidir: lerParaDecidir(cliente),
    decidir: decidir(cliente),
    enviarDoConsultor: enviarDoConsultor(cliente),
    descartar: descartar(cliente),
    marcar: marcar(cliente),
  };
}

export function comporSugestoes(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): ServidorDasSugestoes {
  const cliente = criarClienteDoServidor(ambiente);
  return ligarSugestoes(criarLeitorDoUsuarioSupabase(cliente), {
    sugestoes: criarRepositorioDasSugestoesSupabase(cliente),
    lancamentos: criarRepositorioDosLancamentosSupabase(cliente),
    relogio: relogioDoServidor,
    ids: geradorDeIdDoServidor,
  });
}
