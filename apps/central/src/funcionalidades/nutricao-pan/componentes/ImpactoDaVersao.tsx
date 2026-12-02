import type { ResumoDoPan } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { formatarDiferenca, formatarQuilos, formatarReais, formatarReaisResumido } from '../textos.ts';

type PropsDoImpacto = {
  readonly resumo: ResumoDoPan;
  readonly proximaVersao: number;
  readonly nomeDoSuplemento: (id: string) => string;
  readonly pendencias: number;
  readonly aoVerResumo: () => void;
};

const LINHA = 'flex justify-between gap-2 font-body text-[13px] leading-[18px] text-foreground';

function Diferenca({ valor, formatar }: { readonly valor: number; readonly formatar: (absoluto: number) => string }) {
  return (
    <span className={valor === 0 ? 'text-muted-foreground' : 'font-bold text-status-warning'}>
      {formatarDiferenca(valor, formatar)}
    </span>
  );
}

function custoPorCabeca(resumo: ResumoDoPan): string {
  const custo = resumo.calculo.custoPorCabecaNoAno;
  return typeof custo === 'number' ? formatarReais(custo) : '—';
}

function AcessoAoResumo({ pendencias, aoVerResumo }: Pick<PropsDoImpacto, 'pendencias' | 'aoVerResumo'>) {
  return pendencias > 0 ? (
    <p className="font-body text-xs leading-4 text-muted-foreground">
      Compara só as células sem pendência. O resumo completo abre quando as pendências forem resolvidas.
    </p>
  ) : (
    <Botao variante="texto" className="self-start" onClick={aoVerResumo}>
      Ver resumo completo →
    </Botao>
  );
}

export function ImpactoDaVersao({ resumo, proximaVersao, nomeDoSuplemento, pendencias, aoVerResumo }: PropsDoImpacto) {
  const anterior = resumo.versaoAnterior;
  const diferencaDeCusto = resumo.diferencas.reduce(
    (soma, { custo }) => (typeof custo === 'number' ? soma + custo : soma),
    0,
  );
  return (
    <section
      aria-label="Impacto da nova versão"
      className="flex flex-1 basis-0 flex-col gap-1.5 border border-border bg-card p-4"
    >
      <p className="font-body text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase">
        {anterior === null
          ? `Impacto · v${String(proximaVersao)}`
          : `Impacto · v${String(proximaVersao)} × v${String(anterior)}`}
      </p>
      {resumo.calculo.totaisDoAno.map((total) => {
        const diferenca = resumo.diferencas.find(({ suplemento }) => suplemento === total.suplemento)?.quilos ?? 0;
        return (
          <p key={total.suplemento} className={LINHA}>
            <span>{nomeDoSuplemento(total.suplemento)} no ano</span>
            <span className="tabular-nums">
              {formatarQuilos(total.quilos)} kg
              {anterior === null ? null : (
                <>
                  {' '}
                  <Diferenca valor={diferenca} formatar={formatarQuilos} />
                </>
              )}
            </span>
          </p>
        );
      })}
      <p className={LINHA}>
        <span>Custo no ano{resumo.totalDoAno.temSuplementoSemPreco ? '*' : ''}</span>
        <span className="tabular-nums">
          {formatarReaisResumido(resumo.totalDoAno.custoConhecido)}
          {anterior === null ? null : (
            <>
              {' '}
              <Diferenca valor={diferencaDeCusto} formatar={formatarReaisResumido} />
            </>
          )}
        </span>
      </p>
      <p className={LINHA}>
        <span>Custo por cabeça no ano</span>
        <span className="tabular-nums">{custoPorCabeca(resumo)}</span>
      </p>
      <AcessoAoResumo pendencias={pendencias} aoVerResumo={aoVerResumo} />
    </section>
  );
}
