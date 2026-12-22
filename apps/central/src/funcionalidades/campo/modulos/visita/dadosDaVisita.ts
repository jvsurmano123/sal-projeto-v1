import { visitasNoAparelho, type LocalDoCampo, type VisitaNoAparelho } from '@central/dominio';
import { useMemo } from 'react';
import { localizacaoAtual } from '../../componentes/localizacaoDoAparelho.ts';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';

export function useVisitas(): ReadonlyArray<VisitaNoAparelho> {
  const { campo, perfil } = useFazendaNoCampo();
  return useMemo(() => visitasNoAparelho(campo.fila, perfil.usuarioId), [campo.fila, perfil.usuarioId]);
}

export function useVisita(visitaId: string | undefined): VisitaNoAparelho | null {
  return useVisitas().find((visita) => visita.visitaId === visitaId) ?? null;
}

export async function localDaVisita(): Promise<LocalDoCampo | null> {
  const { latitude, longitude, precisaoM } = await localizacaoAtual();
  if (latitude === null || longitude === null || precisaoM === null) return null;
  return { latitude, longitude, precisaoEmMetros: Math.max(precisaoM, 1) };
}

export function horaNaFazenda(agora: number, fuso: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: fuso,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(agora));
}

export function diaNoFuso(instante: string, fuso: string): string {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, day: '2-digit', month: '2-digit' }).format(
    new Date(instante),
  );
}

export function duracao(minutos: number): string {
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  return horas === 0 ? `${String(resto)} min` : `${String(horas)}h${String(resto).padStart(2, '0')}`;
}

export const SEM_GPS =
  'Não conseguimos o GPS. Ligue a localização do celular e tente de novo: a chegada e a saída da visita precisam dele.';

export function lerKm(texto: string): number | null {
  const limpo = texto.trim().replace(/[.\s]/g, '').replace(',', '.');
  if (limpo === '') return null;
  const valor = Number(limpo);
  return Number.isFinite(valor) && valor >= 0 ? valor : null;
}
