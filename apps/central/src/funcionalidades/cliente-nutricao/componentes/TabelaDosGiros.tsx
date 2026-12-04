import type { GiroDoConfinamentoDaTelaDeNutricao } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { TabelaDeLeitura, type ColunaDeLeitura } from '../../cliente/index.ts';
import { decimal, inteiro, reais } from './formatar.ts';

type Giro = GiroDoConfinamentoDaTelaDeNutricao;

function pesoDoGiro(giro: Giro) {
  if (giro.pesoSaidaKg === null) return `${inteiro(giro.pesoEntradaKg)} → na saída`;
  const estimado = giro.situacao === 'em-andamento' ? '≈ ' : '';
  return `${inteiro(giro.pesoEntradaKg)} → ${estimado}${inteiro(giro.pesoSaidaKg)}`;
}

function Situacao({ giro }: { readonly giro: Giro }) {
  if (giro.situacao === 'em-andamento') {
    return <span className="text-xs leading-4 font-semibold text-status-info">Em andamento · {giro.dias} dias</span>;
  }
  return <span className="text-xs leading-4 font-semibold text-status-ok">✓ Finalizado · romaneio</span>;
}

const COLUNAS_SEM_REAIS: readonly ColunaDeLeitura<Giro>[] = [
  { id: 'giro', titulo: 'Giro · lote', tipo: 'texto', celula: (giro) => `${giro.id} · ${giro.lote}` },
  { id: 'curral', titulo: 'Curral', tipo: 'texto', celula: (giro) => giro.currais },
  { id: 'periodo', titulo: 'Entrada → saída', tipo: 'texto', celula: (giro) => `${giro.entrada} → ${giro.saida}` },
  { id: 'cabecas', titulo: 'Cab', tipo: 'numero', celula: (giro) => inteiro(giro.cabecas) },
  { id: 'peso', titulo: 'Peso ent. → saída', tipo: 'numero', celula: pesoDoGiro },
  { id: 'gmd', titulo: 'GMD', tipo: 'numero', celula: (giro) => decimal(giro.gmdKg, 2) },
  {
    id: 'rendimento',
    titulo: 'Rend.',
    tipo: 'numero',
    celula: (giro) => (giro.rendimentoPct === null ? '—' : `${decimal(giro.rendimentoPct, 1)}%`),
  },
];

const COLUNAS_DE_REAIS: readonly ColunaDeLeitura<Giro>[] = [
  {
    id: 'custo-dia',
    titulo: 'R$/cab/dia',
    tipo: 'numero',
    celula: (giro) => decimal(giro.nutricaoCabDia + giro.operacionalCabDia, 2),
  },
  {
    id: 'lucro',
    titulo: 'Lucro/cab',
    tipo: 'numero',
    celula: (giro) =>
      giro.lucroCabeca === null ? <span className="text-muted-foreground">na saída</span> : reais(giro.lucroCabeca, 0),
  },
];

const COLUNA_DA_SITUACAO: ColunaDeLeitura<Giro> = {
  id: 'situacao',
  titulo: 'Situação',
  tipo: 'texto',
  celula: (giro) => <Situacao giro={giro} />,
};

export function TabelaDosGiros(props: {
  readonly giros: readonly Giro[];
  readonly podeVerReais: 'sim' | 'nao';
  readonly aoEditar?: (giro: Giro) => void;
}) {
  const acao: readonly ColunaDeLeitura<Giro>[] =
    props.aoEditar === undefined
      ? []
      : [
          {
            id: 'acao',
            titulo: 'Ação',
            tipo: 'texto',
            celula: (giro) => (
              <Botao
                variante="texto"
                onClick={() => {
                  props.aoEditar?.(giro);
                }}
              >
                Editar
              </Botao>
            ),
          },
        ];
  const colunas = [
    ...COLUNAS_SEM_REAIS,
    ...(props.podeVerReais === 'sim' ? COLUNAS_DE_REAIS : []),
    COLUNA_DA_SITUACAO,
    ...acao,
  ];
  return (
    <TabelaDeLeitura
      rotulo="Giros do confinamento"
      colunas={colunas}
      linhas={props.giros}
      chaveDaLinha={(giro) => giro.id}
      vazio="Nenhum giro neste retiro e ano."
    />
  );
}

export function GraficoDeGmd(props: { readonly giros: readonly Giro[] }) {
  const maximo = Math.max(0.1, ...props.giros.map((giro) => giro.gmdKg));
  return (
    <ul aria-label="GMD por giro" className="flex flex-col gap-2">
      {props.giros.map((giro) => (
        <li key={giro.id} className="grid grid-cols-[88px_minmax(0,1fr)_56px] items-center gap-3 text-sm leading-5">
          <span className="text-foreground">{giro.id}</span>
          <span className="h-3 bg-secondary">
            <span
              aria-hidden="true"
              className={
                giro.situacao === 'em-andamento'
                  ? 'block h-3 border border-dashed border-chart-1'
                  : 'block h-3 bg-chart-1'
              }
              style={{ width: `${String((giro.gmdKg / maximo) * 100)}%` }}
            />
          </span>
          <span className="text-right font-semibold text-foreground tabular-nums">
            {giro.situacao === 'em-andamento' ? '≈ ' : ''}
            {decimal(giro.gmdKg, 2)}
          </span>
        </li>
      ))}
    </ul>
  );
}
