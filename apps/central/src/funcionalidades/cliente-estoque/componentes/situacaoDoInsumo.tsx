import type { InsumoDoSaldoDaTelaDeEstoque } from '@central/aplicacao';
import { SeloDeStatus, type EstadoDoSelo } from '@central/ui';

type SituacaoDoInsumo = 'ok' | 'baixo' | 'esgotado';

const SELO: Record<SituacaoDoInsumo, { readonly estado: EstadoDoSelo; readonly palavra: string }> = {
  ok: { estado: 'ok', palavra: 'Ok' },
  baixo: { estado: 'warning', palavra: 'Baixo' },
  esgotado: { estado: 'danger', palavra: 'Esgotado' },
};

export function situacaoDoInsumo(insumo: InsumoDoSaldoDaTelaDeEstoque): SituacaoDoInsumo {
  if (insumo.saldo <= 0) return 'esgotado';
  return insumo.saldo < insumo.minimo ? 'baixo' : 'ok';
}

export function SeloDoInsumo({ insumo }: { readonly insumo: InsumoDoSaldoDaTelaDeEstoque }) {
  const { estado, palavra } = SELO[situacaoDoInsumo(insumo)];
  return <SeloDeStatus estado={estado} palavra={palavra} />;
}
