import type { BalancoForrageiro, Epoca } from '@central/dominio';
import type { PremissasDaFazenda } from '@central/aplicacao';
import { decimal, inteiro, percentual, toneladas } from '../exibicao.ts';

const DA_EPOCA: Readonly<Record<Epoca, string>> = { aguas: 'das águas', seca: 'da seca' };

const EPOCAS: ReadonlyArray<Epoca> = ['aguas', 'seca'];

function Numero({ valor, unidade }: { readonly valor: string; readonly unidade: string }) {
  return (
    <span className="flex items-baseline gap-1.5">
      <span className="text-[32px] leading-[38px] font-semibold whitespace-pre text-foreground tabular-nums">
        {valor}
      </span>
      <span className="text-sm leading-[18px] text-muted-foreground">{unidade}</span>
    </span>
  );
}

function EquivalenteDaEpoca({
  epoca,
  balanco,
  premissas,
}: {
  readonly epoca: Epoca;
  readonly balanco: BalancoForrageiro;
  readonly premissas: PremissasDaFazenda;
}) {
  const silagem = balanco[epoca].silagem;
  if (silagem === null) return null;
  const materiaSeca = premissas.materiaSecaDaSilagem.valor;
  const porHectare = premissas.toneladasDeSilagemPorHectare.valor;
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-[13px] leading-4 font-medium text-muted-foreground">
        Equivalente informativo do déficit {DA_EPOCA[epoca]}
      </h3>
      <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
        <Numero valor={`≈ ${inteiro(silagem.toneladas)}`} unidade="t de silagem" />
        <Numero
          valor={`≈ ${decimal(silagem.hectares, silagem.hectares < 10 ? 1 : 0)}`}
          unidade="ha de milho para silagem"
        />
      </div>
      <p className="text-[13px] leading-[18px] text-muted-foreground tabular-nums">
        {`${inteiro(toneladas(silagem.deficitEmKgMs))} t MS ÷ ${percentual(materiaSeca, 0)} de MS = ${inteiro(silagem.toneladas)} t · ÷ ${inteiro(porHectare)} t/ha = ${decimal(silagem.hectares, silagem.hectares < 10 ? 1 : 0)} ha. Só referência: não entra na projeção de insumos.`}
      </p>
    </div>
  );
}

export function SilagemDoDeficit({
  balanco,
  premissas,
}: {
  readonly balanco: BalancoForrageiro;
  readonly premissas: PremissasDaFazenda;
}) {
  const comDeficit = EPOCAS.filter((epoca) => balanco[epoca].silagem !== null);
  return (
    <section
      aria-label="Silagem equivalente ao déficit"
      className="flex grow basis-0 flex-col gap-4 border border-dashed border-muted-foreground bg-secondary px-6 py-5"
    >
      {comDeficit.length === 0 ? (
        <p className="text-sm leading-5 text-muted-foreground">
          Sem déficit nas duas épocas: o pasto cobre a demanda e não há silagem equivalente a mostrar.
        </p>
      ) : (
        comDeficit.map((epoca) => (
          <EquivalenteDaEpoca key={epoca} epoca={epoca} balanco={balanco} premissas={premissas} />
        ))
      )}
    </section>
  );
}
