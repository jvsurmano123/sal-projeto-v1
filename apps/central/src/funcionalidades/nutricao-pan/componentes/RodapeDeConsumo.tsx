import type { ResumoDoPan } from '@central/aplicacao';
import type { QuantidadeDoMes, SuplementoDaVersao, TotalDoSuplemento, TotalSomado } from '@central/dominio';
import { cn } from '@central/ui';
import {
  formatarInteiro,
  formatarQuilos,
  formatarReais,
  formatarReaisPorKg,
  formatarReaisResumido,
  MESES,
} from '../textos.ts';

type PropsDoRodape = {
  readonly resumo: ResumoDoPan;
  readonly nomeDoSuplemento: (id: string) => string;
  readonly mesesParciais: ReadonlySet<number>;
};

const LINHA = 'flex shrink-0 gap-1 border-t pr-2 pl-3';
const NUMERO = 'w-[76px] shrink-0 pr-1 text-right font-body text-[13px] leading-4 tabular-nums';
const MIUDO = 'text-[11px] leading-[14px]';

function Atencao({ children }: { readonly children: string }) {
  return <span className={cn(MIUDO, 'block text-status-warning')}>{children}</span>;
}

function Miudo({ children }: { readonly children: string }) {
  return <span className={cn(MIUDO, 'block font-normal text-muted-foreground')}>{children}</span>;
}

function Sacos({ total, sufixo }: { readonly total: TotalDoSuplemento; readonly sufixo: string }) {
  if (typeof total.sacos !== 'number') return <Atencao>{sufixo === 'sc' ? 'sem peso' : 'sem peso do saco'}</Atencao>;
  return <Miudo>{`${formatarInteiro(total.sacos)} ${sufixo}`}</Miudo>;
}

function Custo({
  total,
  formatar,
}: {
  readonly total: TotalDoSuplemento;
  readonly formatar: (valor: number) => string;
}) {
  if (typeof total.custo !== 'number') return <Atencao>sem preço</Atencao>;
  return <Miudo>{formatar(total.custo)}</Miudo>;
}

function NomeDoSuplemento({ suplemento, nome }: { readonly suplemento: SuplementoDaVersao; readonly nome: string }) {
  return (
    <span role="rowheader" className="w-[170px] shrink-0 font-body text-[13px] leading-4 font-semibold text-foreground">
      {nome}
      <span className={cn(MIUDO, 'block font-normal')}>
        {typeof suplemento.pesoDoSaco === 'number' ? (
          <span className="text-muted-foreground">saco {formatarInteiro(suplemento.pesoDoSaco)} kg</span>
        ) : (
          <span className="text-status-warning">sem peso do saco</span>
        )}
        <span className="text-muted-foreground"> · </span>
        {typeof suplemento.custoPorKg === 'number' ? (
          <span className="text-muted-foreground">{formatarReaisPorKg(suplemento.custoPorKg)}</span>
        ) : (
          <span className="text-status-warning">sem preço</span>
        )}
      </span>
    </span>
  );
}

function CelulaDoMes({ quantidade }: { readonly quantidade: QuantidadeDoMes | undefined }) {
  if (quantidade === undefined) {
    return (
      <span role="cell" className={cn(NUMERO, 'self-center text-muted-foreground')}>
        —
      </span>
    );
  }
  return (
    <span role="cell" className={cn(NUMERO, 'font-semibold text-foreground')}>
      {formatarQuilos(quantidade.quilos)}
      <Sacos total={quantidade} sufixo="sc" />
      <Custo total={quantidade} formatar={formatarReaisResumido} />
    </span>
  );
}

function LinhaDoSuplemento(props: PropsDoRodape & { readonly suplemento: SuplementoDaVersao }) {
  const { resumo, suplemento } = props;
  const doAno = resumo.calculo.totaisDoAno.find((total) => total.suplemento === suplemento.suplemento);
  if (doAno === undefined) return null;
  return (
    <div role="row" className={cn(LINHA, 'items-center border-border py-2')}>
      <NomeDoSuplemento suplemento={suplemento} nome={props.nomeDoSuplemento(suplemento.suplemento)} />
      {MESES.map((mes) => (
        <CelulaDoMes
          key={mes}
          quantidade={resumo.calculo.meses.find(
            (doMes) => doMes.mes === mes && doMes.suplemento === suplemento.suplemento,
          )}
        />
      ))}
      <span
        role="cell"
        className="w-[150px] shrink-0 text-right font-body text-[13px] leading-4 font-semibold tabular-nums"
      >
        {formatarQuilos(doAno.quilos)} kg
        <Sacos total={doAno} sufixo="sacos" />
        <Custo total={doAno} formatar={formatarReais} />
      </span>
    </div>
  );
}

function semPrecoNaLegenda(resumo: ResumoDoPan, nomeDoSuplemento: (id: string) => string): string {
  const semPreco = resumo.versao.suplementos.filter(({ custoPorKg }) => typeof custoPorKg !== 'number');
  if (semPreco.length === 0) return 'kg · R$';
  return `kg · R$ (* sem o ${semPreco.map(({ suplemento }) => nomeDoSuplemento(suplemento)).join(', ')})`;
}

function asterisco(total: TotalSomado | undefined): string {
  return total?.temSuplementoSemPreco === true ? '*' : '';
}

function TotalDosMeses({ resumo, nomeDoSuplemento, mesesParciais }: PropsDoRodape) {
  return (
    <div role="row" className={cn(LINHA, 'items-start border-t-2 border-foreground bg-secondary py-2.5')}>
      <span
        role="rowheader"
        className="w-[170px] shrink-0 font-body text-[13px] leading-4 font-semibold text-foreground"
      >
        Total do mês
        <Miudo>{semPrecoNaLegenda(resumo, nomeDoSuplemento)}</Miudo>
      </span>
      {MESES.map((mes) => {
        const total = resumo.totaisDosMeses.find((doMes) => doMes.mes === mes);
        return (
          <span role="cell" key={mes} className={cn(NUMERO, 'font-semibold text-foreground')}>
            {formatarQuilos(total?.quilos ?? 0)}
            <span className={cn(MIUDO, 'block font-medium')}>
              {`${formatarReaisResumido(total?.custoConhecido ?? 0)}${asterisco(total)}`}
            </span>
            {mesesParciais.has(mes) ? <Atencao>parcial</Atencao> : null}
          </span>
        );
      })}
      <span
        role="cell"
        className="w-[150px] shrink-0 text-right font-body text-sm leading-[18px] font-bold tabular-nums"
      >
        {formatarQuilos(resumo.totalDoAno.quilos)} kg
        <span className="block text-xs leading-4 font-semibold">
          {`${formatarReais(resumo.totalDoAno.custoConhecido)}${asterisco(resumo.totalDoAno)}`}
        </span>
      </span>
    </div>
  );
}

export function RodapeDeConsumo(props: PropsDoRodape) {
  return (
    <div role="rowgroup" aria-label="Consumo planejado por suplemento" className="flex flex-col">
      <div
        role="row"
        className="flex h-9 shrink-0 items-center justify-between border-t-2 border-foreground bg-secondary pr-2 pl-3"
      >
        <span
          role="columnheader"
          className="font-body text-xs leading-4 font-semibold tracking-[0.1em] text-foreground uppercase"
        >
          Consumo planejado por suplemento · kg · sacos · R$
        </span>
        <span className="font-body text-xs leading-4 text-muted-foreground">
          sacos arredondados para cima por suplemento × mês · custo pela fórmula vigente
        </span>
      </div>
      {props.resumo.versao.suplementos.map((suplemento) => (
        <LinhaDoSuplemento key={suplemento.suplemento} {...props} suplemento={suplemento} />
      ))}
      <TotalDosMeses {...props} />
    </div>
  );
}
