import type { Relogio } from '@central/aplicacao';
import type { ExtratoDaParte } from './extratoDoClienteSupabase.ts';
import type { DespesaAprovada } from './leituraDasDespesasSupabase.ts';
import type { LinhaDoDocumentoDeDespesas } from './pdfDasDespesas.ts';

const FUSO_DA_MAXIMA = 'America/Cuiaba';

const ROTULOS_DAS_CATEGORIAS: Readonly<Record<string, string>> = {
  km: 'Km',
  pedagio: 'Pedágio',
  hospedagem: 'Hospedagem',
  alimentacao: 'Alimentação',
  outra: 'Outra',
};

export function categoriaLegivel(categoria: string): string {
  return ROTULOS_DAS_CATEGORIAS[categoria] ?? categoria;
}

export function agoraLegivel(relogio: Relogio): string {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: FUSO_DA_MAXIMA,
  }).format(relogio.agora());
}

export function destinoDaDespesa(visitaId: string | null, nomes: ReadonlyMap<string, string>): string {
  if (visitaId === null) return 'Sem visita';
  return nomes.get(visitaId) ?? 'Fazenda';
}

function comprovanteLegivel(categoria: string, foto: string | null): string {
  if (categoria === 'km') return 'Odômetro';
  return foto === null ? 'Sem comprovante' : 'Anexo';
}

export function linhaDoReembolso(
  despesa: DespesaAprovada,
  nomes: ReadonlyMap<string, string>,
): LinhaDoDocumentoDeDespesas {
  return {
    dia: despesa.dia,
    descricao: despesa.detalhe,
    categoria: categoriaLegivel(despesa.categoria),
    destino: destinoDaDespesa(despesa.visitaId, nomes),
    valor: despesa.valor,
    comprovante: comprovanteLegivel(despesa.categoria, despesa.fotoRef),
  };
}

export function linhaDoExtrato(item: ExtratoDaParte, nomes: ReadonlyMap<string, string>): LinhaDoDocumentoDeDespesas {
  return {
    dia: item.dia,
    descricao: item.categoria,
    categoria: categoriaLegivel(item.categoria),
    destino: destinoDaDespesa(item.visitaId, nomes),
    valor: item.valor,
    comprovante: comprovanteLegivel(item.categoria, item.fotoRef),
  };
}

export function somar(linhas: ReadonlyArray<LinhaDoDocumentoDeDespesas>): number {
  return linhas.reduce((total, linha) => total + linha.valor, 0);
}
