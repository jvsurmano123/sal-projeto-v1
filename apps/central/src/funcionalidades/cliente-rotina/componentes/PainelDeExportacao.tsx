import type { LancamentoDeDistribuicaoDaTelaDeRotina } from '@central/aplicacao';
import { cn } from '@central/ui';

const CELULA = 'h-10 px-3.5 text-sm font-medium text-foreground border-l border-border';

const CABECALHO = ['Data', 'Retiro', 'Pasto', 'Sacos', 'Reservatório', 'Qualidade', 'Envio'];

function celula(valor: string | number | null): string {
  const texto = valor === null ? '' : String(valor);
  return `"${texto.replaceAll('"', '""')}"`;
}

function csvDe(lancamentos: readonly LancamentoDeDistribuicaoDaTelaDeRotina[]): string {
  const linhas = lancamentos.map((lancamento) =>
    [
      lancamento.data,
      lancamento.retiro,
      lancamento.pasto,
      lancamento.sacosAdicionados,
      lancamento.reservatorio,
      lancamento.qualidade,
      lancamento.envio,
    ]
      .map(celula)
      .join(';'),
  );
  return `\ufeff${[CABECALHO.map(celula).join(';'), ...linhas].join('\r\n')}`;
}

export function baixarPlanilhaDeDistribuicoes(lancamentos: readonly LancamentoDeDistribuicaoDaTelaDeRotina[]) {
  const arquivo = new Blob([csvDe(lancamentos)], { type: 'text/csv;charset=utf-8' });
  const endereco = URL.createObjectURL(arquivo);
  const link = document.createElement('a');
  link.href = endereco;
  link.download = 'distribuicoes.csv';
  link.click();
  URL.revokeObjectURL(endereco);
}

export function PainelDeExportacao(props: { readonly vazio: 'sim' | 'nao'; readonly aoExportar: () => void }) {
  return (
    <div role="group" aria-label="Exportar" className="flex flex-wrap items-center border border-input bg-card">
      <span className="flex h-10 items-center px-3.5 text-sm font-semibold text-foreground">Exportar</span>
      <button
        type="button"
        disabled={props.vazio === 'sim'}
        onClick={props.aoExportar}
        className={cn(CELULA, 'cursor-pointer hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50')}
      >
        Planilha (CSV)
      </button>
    </div>
  );
}
