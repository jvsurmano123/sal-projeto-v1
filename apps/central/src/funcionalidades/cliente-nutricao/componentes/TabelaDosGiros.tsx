import type { GiroDoConfinamentoDaTelaDeNutricao } from '@central/aplicacao';
import { TabelaDeLeitura, type ColunaDeLeitura } from '../../cliente/index.ts';
import { decimal, inteiro, reais } from './formatar.ts';

type Giro = GiroDoConfinamentoDaTelaDeNutricao;

function naSaida(valor: number | null, formatar: (numero: number) => string) {
  return valor === null ? <span className="text-muted-foreground">na saída</span> : formatar(valor);
}

function pesoDoGiro(giro: Giro) {
  if (giro.pesoSaidaKg === null) return `${inteiro(giro.pesoEntradaKg)} → na saída`;
  const estimado = giro.situacao === 'em-andamento' ? '≈ ' : '';
  return `${inteiro(giro.pesoEntradaKg)} → ${estimado}${inteiro(giro.pesoSaidaKg)}`;
}

function colunasDosGiros(podeVerReais: 'sim' | 'nao'): readonly ColunaDeLeitura<Giro>[] {
  const comuns: readonly ColunaDeLeitura<Giro>[] = [
    { id: 'giro', titulo: 'Giro', tipo: 'texto', celula: (giro) => `${giro.id} · ${giro.lote}` },
    { id: 'retiro', titulo: 'Retiro · currais', tipo: 'texto', celula: (giro) => `${giro.retiro} · ${giro.currais}` },
    { id: 'periodo', titulo: 'Entrada → saída', tipo: 'texto', celula: (giro) => `${giro.entrada} → ${giro.saida}` },
    { id: 'cabecas', titulo: 'Cab', tipo: 'numero', celula: (giro) => inteiro(giro.cabecas) },
    { id: 'dias', titulo: 'Dias', tipo: 'numero', celula: (giro) => inteiro(giro.dias) },
    {
      id: 'peso',
      titulo: 'Peso entrada → saída (kg)',
      tipo: 'numero',
      celula: pesoDoGiro,
    },
    {
      id: 'gmd',
      titulo: 'GMD (kg)',
      tipo: 'numero',
      celula: (giro) => (giro.situacao === 'em-andamento' ? `≈ ${decimal(giro.gmdKg, 2)}` : decimal(giro.gmdKg, 2)),
    },
    { id: 'gdc', titulo: 'GDC (kg)', tipo: 'numero', celula: (giro) => naSaida(giro.gdcKg, (v) => decimal(v, 2)) },
    {
      id: 'rendimento',
      titulo: 'Rend. (%)',
      tipo: 'numero',
      celula: (giro) => naSaida(giro.rendimentoPct, (v) => decimal(v, 1)),
    },
    {
      id: 'conversao',
      titulo: 'Conv.',
      tipo: 'numero',
      celula: (giro) => naSaida(giro.conversao, (v) => decimal(v, 1)),
    },
    {
      id: 'eficiencia',
      titulo: 'Efic. (%)',
      tipo: 'numero',
      celula: (giro) => naSaida(giro.eficienciaPct, (v) => decimal(v, 1)),
    },
  ];
  if (podeVerReais === 'nao') return comuns;
  return [
    ...comuns,
    {
      id: 'custo-dia',
      titulo: 'Custo (R$/cab/dia)',
      tipo: 'numero',
      celula: (giro) => reais(giro.nutricaoCabDia + giro.operacionalCabDia, 2),
    },
    {
      id: 'arroba',
      titulo: 'Custo da @',
      tipo: 'numero',
      celula: (giro) => naSaida(giro.custoArroba, (v) => reais(v, 0)),
    },
    {
      id: 'lucro',
      titulo: 'Lucro/cab',
      tipo: 'numero',
      celula: (giro) => naSaida(giro.lucroCabeca, (v) => reais(v, 0)),
    },
  ];
}

export function TabelaDosGiros(props: { readonly giros: readonly Giro[]; readonly podeVerReais: 'sim' | 'nao' }) {
  return (
    <TabelaDeLeitura
      rotulo="Giros do confinamento"
      colunas={colunasDosGiros(props.podeVerReais)}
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
