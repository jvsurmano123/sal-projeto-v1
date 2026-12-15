import {
  aplicarLancamento,
  autorizarLancamento,
  diaNaFazenda,
  falha,
  fotoDoAparelho,
  sucesso,
  VERSAO_DA_REGRA_DO_CAMPO,
  VERSAO_DO_PAYLOAD_DO_CAMPO,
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
import type { CofreDoCampo } from './portas.ts';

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
};

export type ErroDeLancarNoCampo = ErroDoCampo | RecusaNaFazenda | { readonly codigo: 'sem_pacote_no_aparelho' };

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

function identificacaoDoLancamento(ids: GeradorDeId, agora: number, autorId: string) {
  return { id: ids.gerar(), registradoEm: new Date(agora).toISOString(), autorId };
}

export function criarLancarNoCampo({ cofre, relogio, ids }: DependenciasDeLancarNoCampo) {
  return async (comando: ComandoDeLancarNoCampo): Promise<Resultado<LancadoNoAparelho, ErroDeLancarNoCampo>> => {
    const { usuario, fazendaId, fato } = comando;
    const pacote = await cofre.lerPacote(fazendaId);
    if (pacote === null) return falha({ codigo: 'sem_pacote_no_aparelho' });
    const foto = fotoDoAparelho(pacote, await cofre.lerFila(fazendaId));
    const autorizado = autorizarLancamento(foto, fato, usuario);
    if (!autorizado.ok) return autorizado;
    const agora = relogio.agora();
    const hoje = diaNaFazenda(agora, pacote.fuso);
    const lancamento = montarLancamento(pacote, comando, identificacaoDoLancamento(ids, agora, usuario.id));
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
