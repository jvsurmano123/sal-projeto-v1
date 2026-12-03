import type { PluviometroDaTelaDePastagem } from '@central/aplicacao';

export const MESES_CURTOS = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
] as const;

const LARGURA = 720;
const ALTURA = 200;
const TOPO = 12;
const PASSO = LARGURA / 12;

type Escala = (valor: number) => number;

function linha(valores: readonly number[], escala: Escala) {
  return valores
    .map(
      (valor, indice) =>
        `${indice === 0 ? 'M' : 'L'}${(indice * PASSO + PASSO / 2).toFixed(1)},${escala(valor).toFixed(1)}`,
    )
    .join(' ');
}

function Barras(props: {
  readonly valores: readonly (number | null)[];
  readonly mesEmAndamento: number;
  readonly escala: Escala;
}) {
  return props.valores.map((valor, indice) => {
    if (valor === null) return null;
    const emAndamento = indice + 1 === props.mesEmAndamento;
    return (
      <rect
        key={MESES_CURTOS[indice]}
        x={indice * PASSO + PASSO / 2 - 14}
        y={props.escala(valor)}
        width="28"
        height={ALTURA - props.escala(valor)}
        strokeWidth={emAndamento ? 1.5 : 0}
        strokeDasharray={emAndamento ? '3 3' : undefined}
        className={emAndamento ? 'fill-none stroke-chart-3' : 'fill-chart-3'}
      />
    );
  });
}

function Rotulos(props: { readonly valores: readonly (number | null)[]; readonly mesEmAndamento: number }) {
  return MESES_CURTOS.map((mes, indice) => {
    const valor = props.valores[indice] ?? null;
    const sufixo = indice + 1 === props.mesEmAndamento ? ' ≈' : '';
    return (
      <text
        key={mes}
        x={indice * PASSO + PASSO / 2}
        y={ALTURA + 18}
        textAnchor="middle"
        className="fill-muted-foreground text-[12px]"
      >
        {mes} {valor === null ? '—' : `${String(valor)}${sufixo}`}
      </text>
    );
  });
}

function GradeHorizontal() {
  return [0, 0.5, 1].map((fracao) => (
    <line
      key={fracao}
      x1="0"
      x2={LARGURA}
      y1={TOPO + (ALTURA - TOPO) * fracao}
      y2={TOPO + (ALTURA - TOPO) * fracao}
      className="stroke-border"
      strokeDasharray="4 4"
    />
  ));
}

export function GraficoDeChuva(props: {
  readonly pluviometro: PluviometroDaTelaDePastagem;
  readonly ano: number;
  readonly mesEmAndamento: number;
}) {
  const { pluviometro } = props;
  const todos = [...pluviometro.anoAtual, ...pluviometro.mediaHistorica, ...pluviometro.anoAnterior];
  const maximo = Math.ceil(Math.max(...todos.map((valor) => valor ?? 0)) / 100) * 100;
  const escala: Escala = (valor) => TOPO + (ALTURA - TOPO) * (1 - valor / maximo);
  return (
    <figure className="flex flex-col gap-2">
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${String(LARGURA)} ${String(ALTURA + 30)}`}
          role="img"
          aria-label={`Chuva mensal de ${String(props.ano)} no pluviômetro ${pluviometro.nome}, com média histórica e ano anterior`}
          className="h-auto w-full min-w-[640px]"
        >
          <GradeHorizontal />
          <Barras valores={pluviometro.anoAtual} mesEmAndamento={props.mesEmAndamento} escala={escala} />
          <path
            d={linha(pluviometro.mediaHistorica, escala)}
            fill="none"
            strokeWidth="1.6"
            strokeDasharray="5 4"
            className="stroke-foreground"
          />
          <path d={linha(pluviometro.anoAnterior, escala)} fill="none" strokeWidth="1.6" className="stroke-chart-2" />
          <Rotulos valores={pluviometro.anoAtual} mesEmAndamento={props.mesEmAndamento} />
        </svg>
      </div>
      <figcaption className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
        <span>■ {props.ano} (mm)</span>
        <span>-- Média histórica</span>
        <span>— {props.ano - 1}</span>
        <span>Mês em andamento: barra vazada tracejada · lido no pluviômetro pelo capataz, no campo</span>
      </figcaption>
    </figure>
  );
}
