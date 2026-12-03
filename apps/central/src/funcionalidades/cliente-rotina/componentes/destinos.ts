import { enderecoDaFazenda, type AbaDoNucleo } from '../../carteira/index.ts';

const DESTINOS: Readonly<Record<string, AbaDoNucleo>> = {
  'Abrir lote': 'lotes',
  'Abrir estoque': 'saldos',
  'Entrada de estoque': 'saldos',
  'Ver pendências': 'revisoes',
  'Ver os dois': 'distribuicoes',
};

export function destinoDaAcao(fazendaId: string, acao: string) {
  const aba = DESTINOS[acao];
  return aba === undefined ? undefined : enderecoDaFazenda(fazendaId, aba);
}
