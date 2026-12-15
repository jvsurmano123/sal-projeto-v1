import {
  AREAS_DA_SAUDE,
  piorEstadoDaArea,
  piorFaixaDaSaude,
  type AreaDaSaude,
  type EstadoDaArea,
  type FaixaDaSaude,
} from '@central/dominio';
import type { AreaForaDaMeta, ClienteDaRegiao } from '../../funcionalidades/gestao-regional/tipos.ts';

export type SaudeDaLinha = {
  readonly fazenda_id: string;
  readonly cliente_id: string;
  readonly situacao: string;
  readonly nota: number | null;
  readonly faixa: string;
  readonly areas: unknown;
};

export type SaudeSemSatisfacaoDaLinha = {
  readonly fazenda_id: string;
  readonly cliente_id: string;
  readonly situacao: string;
  readonly nota_sem_satisfacao: number | null;
  readonly faixa_sem_satisfacao: string;
  readonly areas: unknown;
};

export function saudesPreferindoACompleta(
  completas: ReadonlyArray<SaudeDaLinha>,
  semSatisfacao: ReadonlyArray<SaudeSemSatisfacaoDaLinha>,
): ReadonlyArray<SaudeDaLinha> {
  const comCompleta = new Set(completas.map(({ fazenda_id }) => fazenda_id));
  const simples = semSatisfacao
    .filter(({ fazenda_id }) => !comCompleta.has(fazenda_id))
    .map(({ nota_sem_satisfacao, faixa_sem_satisfacao, ...resto }) => ({
      ...resto,
      nota: nota_sem_satisfacao,
      faixa: faixa_sem_satisfacao,
    }));
  return [...completas, ...simples];
}

export const IMPLANTACAO = 'em implantação · sem base ainda';

const ESTADOS_DA_AREA: Readonly<Record<string, EstadoDaArea>> = {
  verde: 'verde',
  amarelo: 'amarelo',
  vermelho: 'vermelho',
  sem_base: 'sem_base',
};

const FAIXAS_DA_SAUDE: Readonly<Record<string, FaixaDaSaude>> = {
  verde: 'verde',
  amarelo: 'amarelo',
  vermelho: 'vermelho',
  sem_base: 'sem_base',
  em_implantacao: 'em_implantacao',
};

const FAIXAS_DA_CARTEIRA: Readonly<Record<FaixaDaSaude, ClienteDaRegiao['faixa']>> = {
  verde: 'ok',
  amarelo: 'warning',
  vermelho: 'danger',
  sem_base: 'sem_base',
  em_implantacao: 'sem_base',
};

const ROTULOS_DAS_AREAS: Readonly<Record<AreaDaSaude, string>> = {
  nutricao: 'Nutrição',
  pastagem: 'Pastagem',
  sanidade: 'Sanidade',
  rebanho: 'Rebanho',
  rotina: 'Rotina',
};

export function faixaDaCarteira(faixa: FaixaDaSaude): ClienteDaRegiao['faixa'] {
  return FAIXAS_DA_CARTEIRA[faixa];
}

export function saudesDoCliente(saudes: ReadonlyArray<SaudeDaLinha>, clienteId: string) {
  return saudes.filter(({ cliente_id }) => cliente_id === clienteId);
}

function saudesCalculadas(saudes: ReadonlyArray<SaudeDaLinha>) {
  return saudes.filter(({ situacao, nota }) => situacao === 'calculada' && nota !== null);
}

function faixaDaLinha(valor: string): FaixaDaSaude {
  return FAIXAS_DA_SAUDE[valor] ?? 'sem_base';
}

export function saudeDoCliente(saudes: ReadonlyArray<SaudeDaLinha>): number | null {
  const notas = saudesCalculadas(saudes).flatMap(({ nota }) => (nota === null ? [] : [nota]));
  return notas.length === 0 ? null : Math.min(...notas);
}

export function faixaDoCliente(saudes: ReadonlyArray<SaudeDaLinha>): FaixaDaSaude {
  const calculadas = saudesCalculadas(saudes);
  if (calculadas.length > 0) return piorFaixaDaSaude(calculadas.map(({ faixa }) => faixaDaLinha(faixa)));
  return saudes.some(({ situacao }) => situacao === 'em_implantacao') ? 'em_implantacao' : 'sem_base';
}

function ehObjeto(valor: unknown): valor is Readonly<Record<string, unknown>> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function estadoDaLinha(areas: unknown, area: AreaDaSaude): EstadoDaArea {
  if (!ehObjeto(areas)) return 'sem_base';
  const estado = areas[area];
  return typeof estado === 'string' ? (ESTADOS_DA_AREA[estado] ?? 'sem_base') : 'sem_base';
}

export function areasForaDaMeta(saudes: ReadonlyArray<SaudeDaLinha>): ReadonlyArray<AreaForaDaMeta> {
  return AREAS_DA_SAUDE.flatMap((area): ReadonlyArray<AreaForaDaMeta> => {
    const pior = piorEstadoDaArea(saudes.map(({ areas }) => estadoDaLinha(areas, area)));
    if (pior === 'amarelo') return [{ area: ROTULOS_DAS_AREAS[area], faixa: 'warning' }];
    if (pior === 'vermelho') return [{ area: ROTULOS_DAS_AREAS[area], faixa: 'danger' }];
    return [];
  });
}
