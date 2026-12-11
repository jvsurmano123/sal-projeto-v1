import type { InsumoDoSaldoDaTelaDeEstoque } from '@central/aplicacao';
import { TextoDeStatus, type SituacaoDoTexto } from './TextoDeStatus.tsx';

type SituacaoDoInsumo = 'ok' | 'baixo' | 'esgotado';

const SELO: Record<SituacaoDoInsumo, { readonly situacao: SituacaoDoTexto; readonly palavra: string }> = {
  ok: { situacao: 'ok', palavra: 'Ok' },
  baixo: { situacao: 'warning', palavra: 'Baixo' },
  esgotado: { situacao: 'danger', palavra: 'Esgotado' },
};

export function situacaoDoInsumo(insumo: InsumoDoSaldoDaTelaDeEstoque): SituacaoDoInsumo {
  if (insumo.saldo <= 0) return 'esgotado';
  return insumo.saldo < insumo.minimo ? 'baixo' : 'ok';
}

export function SeloDoInsumo({ insumo }: { readonly insumo: InsumoDoSaldoDaTelaDeEstoque }) {
  if (insumo.saldoInicial === 'desconhecido') {
    return <span className="text-[13px] leading-4 text-muted-foreground">Sem contagem</span>;
  }
  const { situacao, palavra } = SELO[situacaoDoInsumo(insumo)];
  return <TextoDeStatus situacao={situacao}>{palavra}</TextoDeStatus>;
}
