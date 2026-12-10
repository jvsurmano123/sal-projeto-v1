import {
  AREAS_DA_SAUDE,
  piorEstadoDaArea,
  piorFaixaDaSaude,
  type AreaDaSaude,
  type EstadoDaArea,
  type FaixaDaSaude,
} from '@central/dominio';
import type { AreaForaDaMeta, ClienteDaRegiao } from '../../funcionalidades/gestao-regional/tipos.ts';
import type { LinhasDaRegiao } from './regiaoDaGestao.ts';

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

export function saudesDoCliente(linhas: LinhasDaRegiao, clienteId: string) {
  return linhas.saudes.filter(({ cliente_id }) => cliente_id === clienteId);
}

function saudesCalculadas(saudes: LinhasDaRegiao['saudes']) {
  return saudes.filter(({ situacao, nota }) => situacao === 'calculada' && nota !== null);
}

function faixaDaLinha(valor: string): FaixaDaSaude {
  return FAIXAS_DA_SAUDE[valor] ?? 'sem_base';
}

export function saudeDoCliente(saudes: LinhasDaRegiao['saudes']): number | null {
  const notas = saudesCalculadas(saudes).flatMap(({ nota }) => (nota === null ? [] : [nota]));
  return notas.length === 0 ? null : Math.min(...notas);
}

export function faixaDoCliente(saudes: LinhasDaRegiao['saudes']): FaixaDaSaude {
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

export function areasForaDaMeta(saudes: LinhasDaRegiao['saudes']): ReadonlyArray<AreaForaDaMeta> {
  return AREAS_DA_SAUDE.flatMap((area): ReadonlyArray<AreaForaDaMeta> => {
    const pior = piorEstadoDaArea(saudes.map(({ areas }) => estadoDaLinha(areas, area)));
    if (pior === 'amarelo') return [{ area: ROTULOS_DAS_AREAS[area], faixa: 'warning' }];
    if (pior === 'vermelho') return [{ area: ROTULOS_DAS_AREAS[area], faixa: 'danger' }];
    return [];
  });
}
