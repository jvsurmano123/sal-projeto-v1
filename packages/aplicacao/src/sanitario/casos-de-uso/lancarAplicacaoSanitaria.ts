import {
  aplicacaoPrevistaDoLote,
  autorizar,
  criarCabecas,
  criarDiaDaFazenda,
  criarEventoDeAplicacaoSanitaria,
  falha,
  paraDiaDaFazenda,
  registrarAplicacaoSanitaria,
  sucesso,
  type AplicacaoRegistrada,
  type ErroDaAplicacaoSanitaria,
  type ErroDeCabecas,
  type ErroDeDiaDaFazenda,
  type ErroDoEventoDeAplicacaoSanitaria,
  type EventoDeAplicacaoSanitaria,
  type Instante,
  type ItemDoCalendarioSanitario,
  type RecusaNaFazenda,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { GeradorDeIdDeEvento, RegistradorDeEventos } from '../../campo/portas.ts';
import type { Relogio } from '../../compartilhado/portas.ts';
import type { LeitorDoSanitario, LoteDoSanitario } from '../portas.ts';

export type ComandoDeLancarAplicacaoSanitaria = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly loteId: string;
  readonly itemId: string;
  readonly dia: string;
  readonly cabecas: number;
};

export type ErroDeLancarAplicacaoSanitaria =
  | RecusaNaFazenda
  | FalhaDeConexao
  | ErroDeDiaDaFazenda
  | ErroDeCabecas
  | ErroDaAplicacaoSanitaria
  | ErroDoEventoDeAplicacaoSanitaria
  | { readonly codigo: 'lote_nao_encontrado'; readonly fazendaId: string; readonly loteId: string }
  | { readonly codigo: 'item_nao_encontrado'; readonly fazendaId: string; readonly itemId: string }
  | { readonly codigo: 'aplicacao_nao_prevista_no_lote'; readonly itemId: string; readonly loteId: string };

export type DependenciasDeLancarAplicacaoSanitaria = {
  readonly sanitario: LeitorDoSanitario;
  readonly eventos: RegistradorDeEventos<EventoDeAplicacaoSanitaria>;
  readonly relogio: Relogio;
  readonly ids: GeradorDeIdDeEvento;
};

type Resposta = Promise<Resultado<EventoDeAplicacaoSanitaria, ErroDeLancarAplicacaoSanitaria>>;

type AlvoDaBaixa = { readonly lote: LoteDoSanitario; readonly item: ItemDoCalendarioSanitario };

async function lerAlvoDaBaixa(
  dependencias: DependenciasDeLancarAplicacaoSanitaria,
  comando: ComandoDeLancarAplicacaoSanitaria,
): Promise<Resultado<AlvoDaBaixa, ErroDeLancarAplicacaoSanitaria>> {
  const { usuario, fazendaId, loteId, itemId } = comando;
  const lote = await dependencias.sanitario.lerLoteDoSanitario(fazendaId, loteId);
  if (!lote.ok) return lote;
  if (lote.valor === null) return falha({ codigo: 'lote_nao_encontrado', fazendaId, loteId });
  const acao = { tipo: 'dar_baixa_sanitaria', retiroId: lote.valor.retiroId } as const;
  const autorizado = autorizar(usuario, acao, { id: fazendaId });
  if (!autorizado.ok) return autorizado;
  const item = await dependencias.sanitario.lerItemVigente(fazendaId, itemId);
  if (!item.ok) return item;
  if (item.valor === null) return falha({ codigo: 'item_nao_encontrado', fazendaId, itemId });
  return sucesso({ lote: lote.valor, item: item.valor });
}

async function gravarEvento(
  dependencias: DependenciasDeLancarAplicacaoSanitaria,
  alvo: AlvoDaBaixa & { readonly fazendaId: string; readonly agora: Instante },
  registrada: AplicacaoRegistrada,
): Resposta {
  const evento = criarEventoDeAplicacaoSanitaria({
    id: dependencias.ids.gerar(),
    agora: alvo.agora,
    fusoDaFazenda: alvo.lote.fusoDaFazenda,
    fazendaId: alvo.fazendaId,
    versaoDoLote: alvo.lote.versao,
    registrada,
  });
  if (!evento.ok) return evento;
  const registro = await dependencias.eventos.registrar(evento.valor);
  return registro.ok ? evento : registro;
}

async function darBaixa(
  dependencias: DependenciasDeLancarAplicacaoSanitaria,
  comando: ComandoDeLancarAplicacaoSanitaria,
  alvo: AlvoDaBaixa,
): Resposta {
  const { lote, item } = alvo;
  const dia = criarDiaDaFazenda(comando.dia);
  if (!dia.ok) return dia;
  const cabecas = criarCabecas(comando.cabecas);
  if (!cabecas.ok) return cabecas;
  const aplicacoes = await dependencias.sanitario.lerAplicacoes(comando.fazendaId, lote.loteId, item.id);
  if (!aplicacoes.ok) return aplicacoes;
  const agora = dependencias.relogio.agora();
  const hoje = paraDiaDaFazenda(agora, lote.fusoDaFazenda);
  const prevista = aplicacaoPrevistaDoLote({ hoje, item, lote, aplicacoes: aplicacoes.valor });
  if (prevista === undefined) {
    return falha({ codigo: 'aplicacao_nao_prevista_no_lote', itemId: item.id, loteId: lote.loteId });
  }
  const registrada = registrarAplicacaoSanitaria(prevista, { dia: dia.valor, cabecas: cabecas.valor });
  if (!registrada.ok) return registrada;
  return gravarEvento(dependencias, { ...alvo, fazendaId: comando.fazendaId, agora }, registrada.valor);
}

export function criarLancarAplicacaoSanitaria(dependencias: DependenciasDeLancarAplicacaoSanitaria) {
  return async function lancarAplicacaoSanitaria(comando: ComandoDeLancarAplicacaoSanitaria): Resposta {
    const alvo = await lerAlvoDaBaixa(dependencias, comando);
    if (!alvo.ok) return alvo;
    return darBaixa(dependencias, comando, alvo.valor);
  };
}
