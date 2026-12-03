import type { GiroDoConfinamentoDaTelaDeNutricao } from '@central/aplicacao';
import { cn } from '@central/ui';
import { decimal, inteiro, reais } from './formatar.ts';
import { mediaPorCabeca } from './mediaDosGiros.ts';

type Giro = GiroDoConfinamentoDaTelaDeNutricao;

type Indicador = {
  readonly rotulo: string;
  readonly valor: string;
  readonly unidade?: string | undefined;
  readonly destaque?: 'sim';
};

const KG_POR_ARROBA = 15;

function pesoDeCarcacaKg(giro: Giro) {
  if (giro.pesoSaidaKg === null || giro.rendimentoPct === null) return null;
  return (giro.pesoSaidaKg * giro.rendimentoPct) / 100;
}

function formatar(valor: number | null, casas: number) {
  return valor === null ? 'sem base' : decimal(valor, casas);
}

const MEDIAS: readonly {
  readonly rotulo: string;
  readonly campo: (giro: Giro) => number | null;
  readonly casas: number;
  readonly unidade: string;
}[] = [
  { rotulo: 'GMD', campo: (giro) => giro.gmdKg, casas: 2, unidade: 'kg/dia' },
  { rotulo: 'GDC (ganho de carcaça)', campo: (giro) => giro.gdcKg, casas: 2, unidade: 'kg/dia' },
  { rotulo: 'Rendimento de carcaça', campo: (giro) => giro.rendimentoPct, casas: 1, unidade: '%' },
  { rotulo: 'Conversão alimentar', campo: (giro) => giro.conversao, casas: 1, unidade: ': 1' },
  { rotulo: 'Eficiência alimentar', campo: (giro) => giro.eficienciaPct, casas: 1, unidade: '%' },
];

function indicadoresSemReais(giros: readonly Giro[]): readonly Indicador[] {
  const carcaca = mediaPorCabeca(giros, pesoDeCarcacaKg);
  const dias = mediaPorCabeca(giros, (giro) => giro.dias);
  return [
    ...MEDIAS.map(({ rotulo, campo, casas, unidade }) => ({
      rotulo,
      valor: formatar(mediaPorCabeca(giros, campo), casas),
      unidade,
    })),
    {
      rotulo: 'Peso de carcaça',
      valor: carcaca === null ? 'sem base' : decimal(carcaca / KG_POR_ARROBA, 1),
      unidade: carcaca === null ? undefined : `@ · ${inteiro(carcaca)} kg`,
    },
    { rotulo: 'Dias de confinamento', valor: formatar(dias, 0), unidade: 'dias' },
  ];
}

function indicadoresComReais(giros: readonly Giro[], precoDaArroba: number): readonly Indicador[] {
  const media = (campo: (giro: Giro) => number | null) => mediaPorCabeca(giros, campo);
  const nutricao = media((g) => g.nutricaoCabDia);
  const operacional = media((g) => g.operacionalCabDia);
  const custoArroba = media((g) => g.custoArroba);
  const lucro = media((g) => g.lucroCabeca);
  return [
    {
      rotulo: 'Custo nutrição · operacional',
      valor: nutricao === null ? 'sem base' : reais(nutricao, 2),
      unidade: operacional === null ? undefined : `· ${reais(operacional, 2)} /cab/dia`,
    },
    { rotulo: 'Custo da @ produzida', valor: custoArroba === null ? 'sem base' : reais(custoArroba, 0) },
    {
      rotulo: `Lucro por cabeça · @ venda ${reais(precoDaArroba, 0)}`,
      valor: lucro === null ? 'sem base' : reais(lucro, 0),
      destaque: 'sim',
    },
  ];
}

export function IndicadoresDoConfinamento(props: {
  readonly giros: readonly Giro[];
  readonly podeVerReais: 'sim' | 'nao';
  readonly precoDaArroba: number;
}) {
  const finalizados = props.giros.filter((giro) => giro.situacao === 'finalizado');
  const indicadores = [
    ...indicadoresSemReais(finalizados),
    ...(props.podeVerReais === 'sim' ? indicadoresComReais(finalizados, props.precoDaArroba) : []),
  ];
  return (
    <dl className="grid grid-cols-2 border-t border-l border-border bg-card md:grid-cols-3 xl:grid-cols-5">
      {indicadores.map((indicador) => (
        <div
          key={indicador.rotulo}
          className={cn(
            'flex flex-col gap-1 border-r border-b border-border px-5 py-4',
            indicador.destaque === 'sim' && 'bg-status-ok-soft',
          )}
        >
          <dt className="text-[13px] leading-4 text-muted-foreground">{indicador.rotulo}</dt>
          <dd className="flex flex-wrap items-baseline gap-x-1">
            <span className="text-2xl leading-8 font-semibold text-foreground tabular-nums">{indicador.valor}</span>
            {indicador.unidade === undefined ? null : (
              <span className="text-[13px] leading-4 text-muted-foreground">{indicador.unidade}</span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
