import type { PastoDaTelaDePastagem } from '@central/aplicacao';
import { SeloDeStatus } from '@central/ui';
import { agrupar, percentualDeAee, somaDeArea } from './agrupamentos.ts';
import { BarrasHorizontais, CartaoDeGrafico, Rosca, type ItemDeBarra } from './GraficosDeAnalise.tsx';

type Pastos = readonly PastoDaTelaDePastagem[];

function ha(valor: number) {
  return valor.toLocaleString('pt-BR');
}

export function EficienciaDeArea({
  pastos,
  faixas,
  percentual,
}: {
  readonly pastos: Pastos;
  readonly faixas: { boa: number; media: number };
  readonly percentual: number | null;
}) {
  const total = somaDeArea(pastos);
  const efetiva = pastos.reduce((soma, pasto) => soma + pasto.areaEfetivaHa, 0);
  if (percentual === null) {
    return (
      <CartaoDeGrafico titulo="Eficiência de área" subtitulo="Área total × efetiva (sem invasoras)">
        <p className="text-sm text-muted-foreground">Sem base: ainda não há área total para calcular a eficiência.</p>
      </CartaoDeGrafico>
    );
  }
  const selo =
    percentual >= faixas.boa
      ? ({ estado: 'ok', palavra: `Boa · acima de ${String(faixas.boa)}%` } as const)
      : percentual >= faixas.media
        ? ({ estado: 'warning', palavra: `Média · ${String(faixas.media)}–${String(faixas.boa)}%` } as const)
        : ({ estado: 'danger', palavra: `Baixa · abaixo de ${String(faixas.media)}%` } as const);
  const cor = { ok: 'stroke-status-ok', warning: 'stroke-status-warning', danger: 'stroke-status-danger' }[selo.estado];
  return (
    <CartaoDeGrafico titulo="Eficiência de área" subtitulo="Área total × efetiva (sem invasoras)">
      <div className="flex items-center gap-4">
        <Rosca percentual={Math.round(percentual)} cor={cor} />
        <div className="flex flex-col gap-2 text-sm">
          <SeloDeStatus estado={selo.estado} palavra={selo.palavra} />
          <span>■ Efetiva: {ha(efetiva)} ha</span>
          <span>□ Total: {ha(total)} ha</span>
          <span className="text-xs text-muted-foreground">
            Faixas: Boa &gt; {faixas.boa} · Média {faixas.media}–{faixas.boa} · Baixa &lt; {faixas.media}
          </span>
        </div>
      </div>
    </CartaoDeGrafico>
  );
}

export function AreaPorRetiro({ pastos }: { readonly pastos: Pastos }) {
  const itens = agrupar(pastos, (pasto) => pasto.retiro).map((grupo): ItemDeBarra => ({
    chave: grupo.chave,
    rotulo: grupo.chave,
    valor: somaDeArea(grupo.pastos),
    texto: ha(somaDeArea(grupo.pastos)),
    cor: 'bg-chart-1',
  }));
  return (
    <CartaoDeGrafico titulo="Área por retiro" subtitulo="Hectares totais">
      <BarrasHorizontais rotulo="Área por retiro" itens={itens} />
    </CartaoDeGrafico>
  );
}

const FAIXAS_DE_AEE = [
  { rotulo: '90–100%', minimo: 90, maximo: 100, cor: 'bg-chart-1' },
  { rotulo: '80–89%', minimo: 80, maximo: 89, cor: 'bg-chart-1' },
  { rotulo: '60–79%', minimo: 60, maximo: 79, cor: 'bg-chart-2' },
  { rotulo: '< 60%', minimo: 0, maximo: 59, cor: 'bg-status-danger' },
];

export function DistribuicaoDeAee({ pastos }: { readonly pastos: Pastos }) {
  const itens = FAIXAS_DE_AEE.map((faixa): ItemDeBarra => {
    const quantidade = pastos.filter(
      (pasto) => percentualDeAee(pasto) >= faixa.minimo && percentualDeAee(pasto) <= faixa.maximo,
    ).length;
    return { chave: faixa.rotulo, rotulo: faixa.rotulo, valor: quantidade, texto: String(quantidade), cor: faixa.cor };
  });
  return (
    <CartaoDeGrafico titulo="Distribuição de AEE" subtitulo="Área efetivamente empastada · nº de pastos">
      <BarrasHorizontais rotulo="Distribuição de AEE" itens={itens} />
    </CartaoDeGrafico>
  );
}
