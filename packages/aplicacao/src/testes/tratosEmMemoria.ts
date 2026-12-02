import {
  dosePorHectareDeTeste,
  fusoDeTeste,
  hectaresDeTeste,
  idDeEventoDeTeste,
  instanteDeTeste,
  mesDoAnoDeTeste,
} from '@central/dominio/testes';
import type { EventoDoTratoExecutado, TratoExecutado, UsuarioParaAutorizar } from '@central/dominio';
import { criarLancarTratoExecutado } from '../tratos/casos-de-uso/lancarTratoExecutado.ts';
import type { LeitorDosTratos, OperacaoNoCampo } from '../tratos/portas.ts';
import { criarGeradorDeIdFixo, criarRepositorioDeEventosEmMemoria } from './campoEmMemoria.ts';

export const FAZENDA_DOS_TRATOS = 'fazenda-boa-vista';
export const RETIRO_DO_PASTO = 'retiro-sede';
export const AGORA_NOS_TRATOS = instanteDeTeste('2026-10-08T13:00:00Z');

export const ADUBACAO_DE_150_KG_POR_HA_NO_PASTO_DE_40_HA: OperacaoNoCampo = {
  operacao: {
    id: 'adubacao-out-26',
    nome: 'Adubação de manutenção out/26',
    insumoId: 'adubo-npk',
    dosePorHectare: dosePorHectareDeTeste(150),
    mes: mesDoAnoDeTeste(10),
    pastos: [{ pastoId: 'pasto-1', area: hectaresDeTeste(40) }],
  },
  fusoDaFazenda: fusoDeTeste('America/Cuiaba'),
  retiroDosPastos: [{ pastoId: 'pasto-1', retiroId: RETIRO_DO_PASTO }],
};

export type TratosEmMemoria = {
  readonly operacoes: ReadonlyArray<OperacaoNoCampo>;
  readonly executados: ReadonlyArray<TratoExecutado>;
};

export function criarLeitorDosTratosEmMemoria(estado: TratosEmMemoria): LeitorDosTratos {
  return {
    lerOperacaoVigente: async (_fazendaId, operacaoId) => ({
      ok: true,
      valor: estado.operacoes.find((noCampo) => noCampo.operacao.id === operacaoId) ?? null,
    }),
    lerTratosExecutados: async (_fazendaId, operacaoId) => ({
      ok: true,
      valor: estado.executados.filter((executado) => executado.operacaoId === operacaoId),
    }),
  };
}

export function montarCenarioDosTratos(estado: Partial<TratosEmMemoria> = {}) {
  const eventos = criarRepositorioDeEventosEmMemoria<EventoDoTratoExecutado>();
  const lancarTratoExecutado = criarLancarTratoExecutado({
    tratos: criarLeitorDosTratosEmMemoria({
      operacoes: [ADUBACAO_DE_150_KG_POR_HA_NO_PASTO_DE_40_HA],
      executados: [],
      ...estado,
    }),
    eventos,
    relogio: { agora: () => AGORA_NOS_TRATOS },
    ids: criarGeradorDeIdFixo(idDeEventoDeTeste(2)),
  });
  return { eventos, lancarTratoExecutado };
}

export function usuarioDosTratosDeTeste(
  perfil: 'admin' | 'gerente' | 'capataz' | 'vaqueiro' | 'suplementador' | 'leitura',
): UsuarioParaAutorizar {
  return {
    id: `usuario-${perfil}`,
    vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA_DOS_TRATOS, perfil, retiros: [RETIRO_DO_PASTO] }],
    equipeMaxima: [],
  };
}
