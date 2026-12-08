import { contarDiasEntre, criarDiaDaFazenda } from '../compartilhado/datas.ts';

export const DIAS_DE_HISTORICO_NO_APARELHO = 62;

export type ErroDaJanelaDoCampo = { readonly codigo: 'fora_da_janela_do_campo'; readonly limite: number };

export function lancamentoForaDaJanelaDoCampo(diaFato: string, hojeNaFazenda: string): boolean {
  const dia = criarDiaDaFazenda(diaFato);
  const hoje = criarDiaDaFazenda(hojeNaFazenda);
  if (!dia.ok || !hoje.ok) return false;
  return contarDiasEntre(dia.valor, hoje.valor) > DIAS_DE_HISTORICO_NO_APARELHO;
}

export function foraDaJanelaDoCampo(diaFato: string, hojeNaFazenda: string): ErroDaJanelaDoCampo | null {
  return lancamentoForaDaJanelaDoCampo(diaFato, hojeNaFazenda)
    ? { codigo: 'fora_da_janela_do_campo', limite: DIAS_DE_HISTORICO_NO_APARELHO }
    : null;
}
