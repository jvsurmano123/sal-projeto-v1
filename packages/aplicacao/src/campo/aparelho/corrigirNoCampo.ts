import {
  aplicarLancamento,
  autorizarLancamento,
  diaNaFazenda,
  falha,
  fotoDoAparelho,
  sucesso,
  versoesConhecidas,
  type ErroDoCampo,
  type FatoDoCampo,
  type LancamentoDoCampo,
  type PacoteDoCampo,
  type RecusaNaFazenda,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { GeradorDeId, Relogio } from '../../compartilhado/portas.ts';
import { fotoDoNovoLancamento } from './fotosDoCampo.ts';
import { montarLancamento, type CochoJaGuardado } from './lancarNoCampo.ts';
import { temOutraNoCocho, type ConfirmacaoDaSegunda } from './outraNoCocho.ts';
import type { CofreDoCampo, ItemDaFila } from './portas.ts';

export type ComandoDeCorrigir = ConfirmacaoDaSegunda & {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly id: string;
  readonly fato: FatoDoCampo;
};

export type ErroDeCorrigir =
  | ErroDoCampo
  | RecusaNaFazenda
  | CochoJaGuardado
  | {
      readonly codigo:
        'nao_encontrado' | 'so_o_que_foi_recusado' | 'de_outra_pessoa' | 'tipo_diferente' | 'sem_pacote_no_aparelho';
    };

export type DependenciasDeCorrigir = {
  readonly cofre: CofreDoCampo;
  readonly relogio: Relogio;
  readonly ids: GeradorDeId;
};

function conferirItem(item: ItemDaFila, { usuario, fato }: ComandoDeCorrigir): ErroDeCorrigir | null {
  if (item.autorId !== usuario.id) return { codigo: 'de_outra_pessoa' };
  if (item.situacao !== 'recusado' && item.situacao !== 'rejeitado') return { codigo: 'so_o_que_foi_recusado' };
  return item.lancamento.tipo === fato.tipo ? null : { codigo: 'tipo_diferente' };
}

type Correcao = {
  readonly pacote: PacoteDoCampo;
  readonly item: ItemDaFila;
  readonly comando: ComandoDeCorrigir;
};

function corrigeOutro(fato: FatoDoCampo): boolean {
  return fato.tipo === 'distribuicao' && fato.payload.corrigeLancamentoId !== undefined;
}

function versaoReenviada(
  { pacote, item, comando }: Correcao,
  { ids, relogio }: Pick<DependenciasDeCorrigir, 'ids' | 'relogio'>,
): { readonly lancamento: LancamentoDoCampo; readonly hoje: string } {
  const agora = relogio.agora();
  const novo = montarLancamento(
    pacote,
    { fazendaId: comando.fazendaId, diaFato: item.lancamento.diaFato, fato: comando.fato },
    { id: ids.gerar(), registradoEm: new Date(agora).toISOString(), autorId: comando.usuario.id },
  );
  const lancamento = corrigeOutro(comando.fato) ? novo : { ...novo, corrigeEventoId: item.lancamento.id };
  return { lancamento, hoje: diaNaFazenda(agora, pacote.fuso) };
}

function mesmaVersaoCorrigida({ pacote, item, comando }: Correcao): LancamentoDoCampo {
  return { ...item.lancamento, versoesConhecidas: versoesConhecidas(pacote, comando.fato), ...comando.fato };
}

type Corrigido = Pick<ItemDaFila, 'lancamento' | 'hoje' | 'decisao'>;

async function guardar(
  { cofre, ids }: Pick<DependenciasDeCorrigir, 'cofre' | 'ids'>,
  item: ItemDaFila,
  { lancamento, hoje, decisao }: Corrigido,
): Promise<Resultado<null, ErroDeCorrigir>> {
  if (item.situacao === 'recusado') {
    await cofre.reabrir(item.lancamento.id, { lancamento, decisao });
    return sucesso(null);
  }
  const { fazendaId, autorId, autorNome = null } = item;
  const parado = { situacao: 'aguardando_envio', erro: null, enviadoEm: null } as const;
  const trocado = await cofre.substituir(
    item.lancamento.id,
    { fazendaId, autorId, autorNome, lancamento, hoje, decisao, ...parado },
    (foto) => fotoDoNovoLancamento(foto, lancamento.id, ids),
  );
  return trocado ? sucesso(null) : falha({ codigo: 'nao_encontrado' });
}

type AparelhoParaCorrigir = { readonly item: ItemDaFila; readonly pacote: PacoteDoCampo; readonly foto: PacoteDoCampo };

async function lerParaCorrigir(
  cofre: CofreDoCampo,
  comando: ComandoDeCorrigir,
): Promise<Resultado<AparelhoParaCorrigir, ErroDeCorrigir>> {
  const fila = await cofre.lerFila(comando.fazendaId);
  const item = fila.find(({ lancamento }) => lancamento.id === comando.id);
  if (item === undefined) return falha({ codigo: 'nao_encontrado' });
  const erro = conferirItem(item, comando);
  if (erro !== null) return falha(erro);
  const pacote = await cofre.lerPacote(comando.fazendaId);
  if (pacote === null) return falha({ codigo: 'sem_pacote_no_aparelho' });
  const { id, fazendaId, fato, segundaDistribuicao } = comando;
  const noCocho = { id, fazendaId, diaFato: item.lancamento.diaFato, fato };
  if (segundaDistribuicao !== 'confirmada' && (await temOutraNoCocho(cofre, fila, noCocho)))
    return falha({ codigo: 'cocho_ja_lancado_no_aparelho' });
  return sucesso({ item, pacote, foto: fotoDoAparelho(pacote, fila) });
}

export function criarCorrigirNoCampo({ cofre, relogio, ids }: DependenciasDeCorrigir) {
  return async (comando: ComandoDeCorrigir): Promise<Resultado<null, ErroDeCorrigir>> => {
    const lido = await lerParaCorrigir(cofre, comando);
    if (!lido.ok) return lido;
    const { item, pacote, foto } = lido.valor;
    const autorizado = autorizarLancamento(foto, comando.fato, comando.usuario);
    if (!autorizado.ok) return autorizado;
    const correcao = { pacote, item, comando };
    const { lancamento, hoje } =
      item.situacao === 'rejeitado'
        ? versaoReenviada(correcao, { ids, relogio })
        : { lancamento: mesmaVersaoCorrigida(correcao), hoje: item.hoje };
    const aplicado = aplicarLancamento(foto, lancamento, hoje);
    if (!aplicado.ok) return aplicado;
    return guardar({ cofre, ids }, item, { lancamento, hoje, decisao: autorizado.valor });
  };
}
