import { animaisDiaDoLoteNaEpoca } from '@central/dominio';
import type { LinhasDasDistribuicoes } from './linhasDasDistribuicoes.ts';

export function animaisDiaDosLotes(linhas: LinhasDasDistribuicoes): Readonly<Record<string, number>> {
  const cabecas = new Map<string, number>();
  for (const linha of linhas.composicoes) {
    cabecas.set(linha.lote_id, (cabecas.get(linha.lote_id) ?? 0) + linha.cabecas);
  }
  const eventos = linhas.eventosDoRebanho.map((evento) => ({
    id: evento.id,
    tipo: evento.tipo,
    diaFato: evento.dia_fato,
    payload: evento.payload,
  }));
  const resultado: Record<string, number> = {};
  for (const lote of linhas.lotes) {
    const calculado = animaisDiaDoLoteNaEpoca({
      lote: { id: lote.id, cabecasAtuais: cabecas.get(lote.id) ?? 0, criadoEm: lote.criado_em },
      eventos,
      lotesExistentes: linhas.lotes.map((lote) => lote.id),
      inicio: linhas.inicio,
      fim: linhas.fim,
    });
    if (calculado.ok) resultado[lote.id] = calculado.valor;
  }
  return resultado;
}
