import type { ContratoLido, FazendaDaCarteira } from '@central/aplicacao';
import { estaPertoDeRenovar } from '@central/dominio';
import { ROTULO_DA_FREQUENCIA } from './textos.ts';

export type FiltroDoContrato = 'vigentes' | 'perto' | 'encerrados';

export function filtrarContratos(
  contratos: ReadonlyArray<ContratoLido>,
  filtro: FiltroDoContrato,
  { hoje, diasDoAviso }: { readonly hoje: string; readonly diasDoAviso: number | null },
) {
  if (filtro === 'encerrados') return contratos.filter(({ situacao }) => situacao === 'encerrado');
  const vigentes = contratos.filter(({ situacao }) => situacao === 'vigente');
  return filtro === 'vigentes' ? vigentes : vigentes.filter(({ fim }) => estaPertoDeRenovar(fim, hoje, diasDoAviso));
}

export function rotuloDoPrazoDeRenovacao(diasDoAviso: number | null): string {
  return diasDoAviso === null ? 'Perto de renovar' : `Vencem em ${String(diasDoAviso)} dias`;
}

export function diaCurto(dia: string): string {
  const [ano, mes, numero] = dia.slice(0, 10).split('-');
  return `${numero ?? ''}/${mes ?? ''}/${(ano ?? '').slice(2)}`;
}

export function nomeDoCliente(fazendas: ReadonlyArray<FazendaDaCarteira>, clienteId: string): string {
  return fazendas.find((fazenda) => fazenda.clienteId === clienteId)?.clienteNome ?? 'Cliente';
}

function nomeDaFazenda(fazendas: ReadonlyArray<FazendaDaCarteira>, fazendaId: string): string {
  return fazendas.find((fazenda) => fazenda.fazendaId === fazendaId)?.nome ?? 'Fazenda';
}

const MAXIMO_DE_NOMES = 2;

export function resumoDasFazendas(contrato: ContratoLido, fazendas: ReadonlyArray<FazendaDaCarteira>): string {
  const nomes = contrato.fazendas.map(({ fazendaId }) => nomeDaFazenda(fazendas, fazendaId));
  if (nomes.length > MAXIMO_DE_NOMES) return `${String(nomes.length)} fazendas`;
  return nomes.join(', ');
}

export function frequenciasDoContrato(contrato: ContratoLido, fazendas: ReadonlyArray<FazendaDaCarteira>) {
  const grupos = new Map<string, string[]>();
  for (const { fazendaId, frequencia } of contrato.fazendas) {
    const rotulo = ROTULO_DA_FREQUENCIA[frequencia].toLowerCase();
    grupos.set(rotulo, [...(grupos.get(rotulo) ?? []), nomeDaFazenda(fazendas, fazendaId)]);
  }
  if (grupos.size === 1) return [...grupos.keys()];
  return [...grupos].map(([rotulo, nomes]) => `${rotulo} · ${nomes.join(', ')}`);
}
