import {
  aplicarLancamento,
  autorizarLancamento,
  diaNaFazenda,
  falha,
  fotoDoAparelho,
  sucesso,
  versoesConhecidas,
  type DecisaoDeAutorizacao,
  type ErroDoCampo,
  type FatoDoCampo,
  type LancamentoDoCampo,
  type PacoteDoCampo,
  type RecusaNaFazenda,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { GeradorDeId, Relogio } from '../../compartilhado/portas.ts';
import { montarLancamento } from './lancarNoCampo.ts';
import type { CofreDoCampo, ItemDaFila } from './portas.ts';

export type ComandoDeCorrigir = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly id: string;
  readonly fato: FatoDoCampo;
};

export type ErroDeCorrigir =
  | ErroDoCampo
  | RecusaNaFazenda
  | {
      readonly codigo:
        'nao_encontrado' | 'so_o_que_foi_recusado' | 'de_outra_pessoa' | 'tipo_diferente' | 'sem_pacote_no_aparelho';
    };

export type DependenciasDeCorrigir = {
  readonly cofre: CofreDoCampo;
  readonly relogio: Relogio;
  readonly ids: GeradorDeId;
};

function conferirItem(item: ItemDaFila | undefined, { usuario, fato }: ComandoDeCorrigir): ErroDeCorrigir | null {
  if (item === undefined) return { codigo: 'nao_encontrado' };
  if (item.autorId !== usuario.id) return { codigo: 'de_outra_pessoa' };
  if (item.situacao !== 'recusado' && item.situacao !== 'rejeitado') return { codigo: 'so_o_que_foi_recusado' };
  return item.lancamento.tipo === fato.tipo ? null : { codigo: 'tipo_diferente' };
}

type Correcao = {
  readonly pacote: PacoteDoCampo;
  readonly item: ItemDaFila;
  readonly comando: ComandoDeCorrigir;
};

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
  return { lancamento: { ...novo, corrigeEventoId: item.lancamento.id }, hoje: diaNaFazenda(agora, pacote.fuso) };
}

function mesmaVersaoCorrigida({ pacote, item, comando }: Correcao): LancamentoDoCampo {
  return { ...item.lancamento, versoesConhecidas: versoesConhecidas(pacote, comando.fato), ...comando.fato };
}

async function guardar(
  cofre: CofreDoCampo,
  {
    item,
    lancamento,
    hoje,
    decisao,
  }: {
    readonly item: ItemDaFila;
    readonly lancamento: LancamentoDoCampo;
    readonly hoje: string;
    readonly decisao: DecisaoDeAutorizacao;
  },
): Promise<void> {
  if (item.situacao === 'recusado') {
    await cofre.reabrir(item.lancamento.id, { lancamento, decisao });
    return;
  }
  await cofre.enfileirar({
    fazendaId: item.fazendaId,
    lancamento,
    autorId: item.autorId,
    hoje,
    decisao,
    situacao: 'aguardando_envio',
    erro: null,
    enviadoEm: null,
  });
  await cofre.descartar(item.lancamento.id);
}

export function criarCorrigirNoCampo({ cofre, relogio, ids }: DependenciasDeCorrigir) {
  return async (comando: ComandoDeCorrigir): Promise<Resultado<null, ErroDeCorrigir>> => {
    const { fazendaId, id, usuario, fato } = comando;
    const fila = await cofre.lerFila(fazendaId);
    const item = fila.find(({ lancamento }) => lancamento.id === id);
    const erro = conferirItem(item, comando);
    if (erro !== null || item === undefined) return falha(erro ?? { codigo: 'nao_encontrado' });
    const pacote = await cofre.lerPacote(fazendaId);
    if (pacote === null) return falha({ codigo: 'sem_pacote_no_aparelho' });
    const foto = fotoDoAparelho(pacote, fila);
    const autorizado = autorizarLancamento(foto, fato, usuario);
    if (!autorizado.ok) return autorizado;
    const correcao = { pacote, item, comando };
    const { lancamento, hoje } =
      item.situacao === 'rejeitado'
        ? versaoReenviada(correcao, { ids, relogio })
        : { lancamento: mesmaVersaoCorrigida(correcao), hoje: item.hoje };
    const aplicado = aplicarLancamento(foto, lancamento, hoje);
    if (!aplicado.ok) return aplicado;
    await guardar(cofre, { item, lancamento, hoje, decisao: autorizado.valor });
    return sucesso(null);
  };
}
