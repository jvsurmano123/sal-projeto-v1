import type { ForrageirasVigentes } from '@central/aplicacao';
import { DIAS_DO_ANO } from '@central/dominio';
import { emPercentual, formatarNumero } from './formatos.ts';

export function ComoViraSuporte({ forrageiras }: { readonly forrageiras: ForrageirasVigentes }) {
  const exemplo = forrageiras.linhas.find((linha) => linha.suporte !== 'sem_suporte');
  if (exemplo === undefined || exemplo.suporte === 'sem_suporte') return null;
  const { producaoPotencial, diferimento, diasDeSafra } = exemplo.parametros;
  const ofAguas = formatarNumero(emPercentual(forrageiras.manejo.ofertaDeForragemNasAguas), 1);
  const ofSeca = formatarNumero(emPercentual(forrageiras.manejo.ofertaDeForragemNaSeca), 1);
  const diasDeSeca = DIAS_DO_ANO - diasDeSafra;
  return (
    <section aria-label="Como vira suporte" className="flex gap-10 border border-border bg-card px-6 py-5">
      <div className="flex w-[300px] shrink-0 flex-col gap-2">
        <h2 className="font-body text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase">
          Como vira suporte · {exemplo.nome}
        </h2>
        <p className="text-sm leading-5 text-muted-foreground">
          Exemplo com a linha publicada e os parâmetros de manejo v{forrageiras.versaoDoManejo} (OF {ofAguas}% nas águas
          e {ofSeca}% na seca, {diasDeSafra} dias de safra).
        </p>
      </div>
      <div className="flex grow basis-0 flex-col gap-1 text-sm leading-5 tabular-nums">
        <span className="text-status-info">Águas · {diasDeSafra} dias</span>
        <span className="text-foreground">
          ({formatarNumero(producaoPotencial)} − {formatarNumero(diferimento)}) ÷ {diasDeSafra} ÷ {ofAguas}% ={' '}
          <strong className="font-semibold">{formatarNumero(exemplo.suporte.nasAguas)}</strong> kg PV/ha
        </span>
      </div>
      <div className="flex grow basis-0 flex-col gap-1 text-sm leading-5 tabular-nums">
        <span className="text-status-warning">Seca · {diasDeSeca} dias</span>
        <span className="text-foreground">
          {formatarNumero(diferimento)} ÷ {diasDeSeca} ÷ {ofSeca}% ={' '}
          <strong className="font-semibold">{formatarNumero(exemplo.suporte.naSeca)}</strong> kg PV/ha
        </span>
      </div>
    </section>
  );
}
