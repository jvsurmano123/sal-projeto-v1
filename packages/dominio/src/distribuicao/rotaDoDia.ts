import type { SemPlano } from '../nutricao/instrucaoDeCocho.ts';
import type { Sacos, SemPesoDoSaco } from '../nutricao/sacos.ts';

export type SituacaoDoCocho = 'enviado' | 'no_aparelho' | 'falta';

export type EnvioDoLancamento = Exclude<SituacaoDoCocho, 'falta'>;

export type LancamentoDoDia = { readonly cochoId: string; readonly envio: EnvioDoLancamento };

export type CochoDoDia = {
  readonly cochoId: string;
  readonly nome: string;
  readonly ordem: number;
  readonly instrucao: Sacos | SemPesoDoSaco | SemPlano;
  readonly situacao: SituacaoDoCocho;
};

export type RotaDoRetiro = {
  readonly retiroId: string;
  readonly cochos: ReadonlyArray<CochoDoDia>;
  readonly total: number;
  readonly feitos: number;
  readonly noAparelho: number;
  readonly faltam: number;
  readonly sacosDaInstrucao: number;
  readonly cochosSemInstrucao: number;
};

export function situacaoDoCocho(cochoId: string, lancamentos: ReadonlyArray<LancamentoDoDia>): SituacaoDoCocho {
  const doCocho = lancamentos.filter((lancamento) => lancamento.cochoId === cochoId);
  if (doCocho.some(({ envio }) => envio === 'enviado')) return 'enviado';
  if (doCocho.length > 0) return 'no_aparelho';
  return 'falta';
}

function contar(cochos: ReadonlyArray<CochoDoDia>, situacao: SituacaoDoCocho): number {
  return cochos.filter((cocho) => cocho.situacao === situacao).length;
}

export function rotaDoRetiro(retiroId: string, cochos: ReadonlyArray<CochoDoDia>): RotaDoRetiro {
  const emOrdem = [...cochos].sort((um, outro) => um.ordem - outro.ordem);
  const comSacos = emOrdem.flatMap(({ instrucao }) => (typeof instrucao === 'number' ? [instrucao] : []));
  return {
    retiroId,
    cochos: emOrdem,
    total: emOrdem.length,
    feitos: contar(emOrdem, 'enviado'),
    noAparelho: contar(emOrdem, 'no_aparelho'),
    faltam: contar(emOrdem, 'falta'),
    sacosDaInstrucao: comSacos.reduce((soma, quantidade) => soma + quantidade, 0),
    cochosSemInstrucao: emOrdem.length - comSacos.length,
  };
}
