import {
  cabecasDeTeste,
  fusoDeTeste,
  idDeEventoDeTeste,
  instanteDeTeste,
  mesDoAnoDeTeste,
} from '@central/dominio/testes';
import type {
  AplicacaoSanitaria,
  EventoDeAplicacaoSanitaria,
  ItemDoCalendarioSanitario,
  UsuarioParaAutorizar,
} from '@central/dominio';
import { criarLancarAplicacaoSanitaria } from '../sanitario/casos-de-uso/lancarAplicacaoSanitaria.ts';
import type { LeitorDoSanitario, LoteDoSanitario } from '../sanitario/portas.ts';
import { criarGeradorDeIdFixo, criarRepositorioDeEventosEmMemoria } from './campoEmMemoria.ts';

export const FAZENDA_DO_SANITARIO = 'fazenda-boa-vista';
export const RETIRO_SEDE = 'retiro-sede';
export const AGORA_NO_SANITARIO = instanteDeTeste('2026-11-05T13:00:00Z');

export const VACINA_X_PARA_VACAS_EM_NOVEMBRO: ItemDoCalendarioSanitario = {
  id: 'item-vacina-x',
  categoria: 'vaca_com_cria',
  mes: mesDoAnoDeTeste(11),
  produtoId: 'vacina-x',
  dosePorCabeca: 2,
};

export const LOTE_DAS_210_VACAS: LoteDoSanitario = {
  loteId: 'lote-vacas',
  retiroId: RETIRO_SEDE,
  versao: 4,
  fusoDaFazenda: fusoDeTeste('America/Cuiaba'),
  linhas: [{ categoria: 'vaca_com_cria', cabecas: cabecasDeTeste(210) }],
};

export type SanitarioEmMemoria = {
  readonly lotes: ReadonlyArray<LoteDoSanitario>;
  readonly itens: ReadonlyArray<ItemDoCalendarioSanitario>;
  readonly aplicacoes: ReadonlyArray<AplicacaoSanitaria>;
  readonly foraDoAr?: true;
};

const FALHA_DE_CONEXAO = { ok: false, erro: { codigo: 'sem_conexao' } } as const;

export function criarLeitorDoSanitarioEmMemoria(estado: SanitarioEmMemoria): LeitorDoSanitario {
  return {
    lerLoteDoSanitario: async (_fazendaId, loteId) =>
      estado.foraDoAr ? FALHA_DE_CONEXAO : { ok: true, valor: estado.lotes.find((lote) => lote.loteId === loteId) ?? null },
    lerItemVigente: async (_fazendaId, itemId) => ({
      ok: true,
      valor: estado.itens.find((item) => item.id === itemId) ?? null,
    }),
    lerAplicacoes: async (_fazendaId, loteId, itemId) => ({
      ok: true,
      valor: estado.aplicacoes.filter((aplicacao) => aplicacao.loteId === loteId && aplicacao.itemId === itemId),
    }),
  };
}

export function montarCenarioDoSanitario(estado: Partial<SanitarioEmMemoria> = {}) {
  const eventos = criarRepositorioDeEventosEmMemoria<EventoDeAplicacaoSanitaria>();
  const lancarAplicacaoSanitaria = criarLancarAplicacaoSanitaria({
    sanitario: criarLeitorDoSanitarioEmMemoria({
      lotes: [LOTE_DAS_210_VACAS],
      itens: [VACINA_X_PARA_VACAS_EM_NOVEMBRO],
      aplicacoes: [],
      ...estado,
    }),
    eventos,
    relogio: { agora: () => AGORA_NO_SANITARIO },
    ids: criarGeradorDeIdFixo(idDeEventoDeTeste(1)),
  });
  return { eventos, lancarAplicacaoSanitaria };
}

export function usuarioDaFazendaDeTeste(
  perfil: 'admin' | 'gerente' | 'capataz' | 'vaqueiro' | 'suplementador' | 'leitura',
): UsuarioParaAutorizar {
  return {
    id: `usuario-${perfil}`,
    vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA_DO_SANITARIO, perfil, retiros: [RETIRO_SEDE] }],
    equipeMaxima: [],
  };
}
