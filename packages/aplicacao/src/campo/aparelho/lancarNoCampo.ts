import {
  aplicarLancamento,
  autorizarLancamento,
  diaNaFazenda,
  falha,
  distribuicoesForaDosNumeros,
  fotoComNaoRefletidos,
  sucesso,
  VERSAO_DA_REGRA_DO_CAMPO,
  VERSAO_DO_PAYLOAD_DO_CAMPO,
  versoesConhecidas,
  type DecisaoDeAutorizacao,
  type ErroDoCampo,
  type FatoDoCampo,
  type LancamentoDoCampo,
  type NaoRefletido,
  type PacoteDoCampo,
  type RecusaNaFazenda,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { GeradorDeId, Relogio } from '../../compartilhado/portas.ts';
import type { CofreDoCampo, ItemDaFila } from './portas.ts';

export type DependenciasDeLancarNoCampo = {
  readonly cofre: CofreDoCampo;
  readonly relogio: Relogio;
  readonly ids: GeradorDeId;
};

export type ComandoDeLancarNoCampo = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly diaFato: string;
  readonly fato: FatoDoCampo;
  readonly autorNome?: string | null;
  readonly idReservado?: string;
};

export type CochoJaGuardado = { readonly codigo: 'cocho_ja_lancado_no_aparelho' };

export type ErroDeLancarNoCampo =
  ErroDoCampo | RecusaNaFazenda | CochoJaGuardado | { readonly codigo: 'sem_pacote_no_aparelho' };

export type LancadoNoAparelho = { readonly id: string; readonly decisao: DecisaoDeAutorizacao };

export function montarLancamento(
  pacote: PacoteDoCampo,
  { fazendaId, diaFato, fato }: Pick<ComandoDeLancarNoCampo, 'fazendaId' | 'diaFato' | 'fato'>,
  { id, registradoEm, autorId }: Pick<LancamentoDoCampo, 'id' | 'registradoEm' | 'autorId'>,
): LancamentoDoCampo {
  return {
    id,
    fazendaId,
    diaFato,
    registradoEm,
    payloadVersao: VERSAO_DO_PAYLOAD_DO_CAMPO,
    regraVersao: VERSAO_DA_REGRA_DO_CAMPO,
    versoesConhecidas: versoesConhecidas(pacote, fato),
    ...(autorId === undefined ? {} : { autorId }),
    ...fato,
  };
}

export function cochoJaGuardado(
  fila: ReadonlyArray<ItemDaFila>,
  naoRefletidos: ReadonlyArray<NaoRefletido>,
  { diaFato, fato }: Pick<ComandoDeLancarNoCampo, 'diaFato' | 'fato'>,
): CochoJaGuardado | null {
  if (fato.tipo !== 'distribuicao') return null;
  const cocho = { cochoId: fato.payload.cochoId, dia: diaFato };
  return distribuicoesForaDosNumeros(fila, naoRefletidos, cocho).length === 0
    ? null
    : { codigo: 'cocho_ja_lancado_no_aparelho' };
}

function identificacaoDoLancamento(ids: GeradorDeId, agora: number, comando: ComandoDeLancarNoCampo) {
  const id = comando.idReservado ?? ids.gerar();
  return { id, registradoEm: new Date(agora).toISOString(), autorId: comando.usuario.id };
}

export function criarLancarNoCampo({ cofre, relogio, ids }: DependenciasDeLancarNoCampo) {
  return async (comando: ComandoDeLancarNoCampo): Promise<Resultado<LancadoNoAparelho, ErroDeLancarNoCampo>> => {
    const { usuario, fazendaId, fato } = comando;
    const pacote = await cofre.lerPacote(fazendaId);
    if (pacote === null) return falha({ codigo: 'sem_pacote_no_aparelho' });
    const fila = await cofre.lerFila(fazendaId);
    const { foto, naoRefletidos } = fotoComNaoRefletidos(pacote, fila);
    const guardado = cochoJaGuardado(fila, naoRefletidos, comando);
    if (guardado !== null) return falha(guardado);
    const autorizado = autorizarLancamento(foto, fato, usuario);
    if (!autorizado.ok) return autorizado;
    const agora = relogio.agora();
    const hoje = diaNaFazenda(agora, pacote.fuso);
    const lancamento = montarLancamento(pacote, comando, identificacaoDoLancamento(ids, agora, comando));
    const aplicado = aplicarLancamento(foto, lancamento, hoje);
    if (!aplicado.ok) return aplicado;
    await cofre.enfileirar({
      fazendaId,
      lancamento,
      autorId: usuario.id,
      autorNome: comando.autorNome ?? null,
      hoje,
      decisao: autorizado.valor,
      situacao: 'aguardando_envio',
      erro: null,
      enviadoEm: null,
    });
    return sucesso({ id: lancamento.id, decisao: autorizado.valor });
  };
}
