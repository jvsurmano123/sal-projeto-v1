import type { CochoJaLancado, MotivoParaNaoCorrigir, QuemLancou } from '@central/dominio';
import { horaNaFazenda } from './datas.ts';
import { sacosPorExtenso } from './numeros.ts';

export type EscolhaNoCocho = 'segunda' | 'corrigir';

export const FALTA_A_ESCOLHA = 'Escolha: segunda distribuição ou corrigir';

export const MOTIVO_PARA_NAO_CORRIGIR: Readonly<Record<MotivoParaNaoCorrigir, string>> = {
  evento_de_outra_pessoa: 'Só o gerente ou o admin corrige o lançamento de outra pessoa.',
  sem_permissao: 'Seu perfil não corrige lançamentos.',
  em_revisao: 'O lançamento anterior ainda está em revisão.',
  outro_suplemento: 'O lançamento anterior é de outro suplemento.',
};

function nomeDeQuem(quem: QuemLancou): string {
  if (quem.tipo === 'voce') return 'você';
  return quem.tipo === 'pessoa' ? quem.nome : 'outra pessoa';
}

export function textoDoUltimo(jaLancado: CochoJaLancado, fuso: string): string {
  const { ultimo, quem } = jaLancado;
  return `${sacosPorExtenso(ultimo.sacos)} às ${horaNaFazenda(ultimo.registradoEm, fuso)}, por ${nomeDeQuem(quem)}`;
}

export function textoDoAviso(jaLancado: CochoJaLancado, fuso: string): string {
  if (jaLancado.lancamentos === 1) return `Este cocho já recebeu ${textoDoUltimo(jaLancado, fuso)}.`;
  const total = sacosPorExtenso(jaLancado.totalDeSacos);
  const vezes = String(jaLancado.lancamentos);
  return `Este cocho já recebeu ${total} hoje, em ${vezes} lançamentos. O último: ${textoDoUltimo(jaLancado, fuso)}.`;
}
