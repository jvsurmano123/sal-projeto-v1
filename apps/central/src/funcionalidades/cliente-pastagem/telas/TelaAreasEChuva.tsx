import type { DadosDeAreasEChuvaDaTelaDePastagem, PluviometroDaTelaDePastagem } from '@central/aplicacao';
import { Botao, NumeroComUnidade, CampoDeTexto } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao, Dialogo, FiltroPorChips, PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { AreasIntegradas } from '../componentes/AreasIntegradas.tsx';
import { AvisoSimulado } from '../componentes/AvisoSimulado.tsx';
import { GraficoDeChuva } from '../componentes/GraficoDeChuva.tsx';

export const prancheta = 'T-235' as const;

function somaAte(valores: readonly (number | null)[], mes: number) {
  return valores.slice(0, mes).reduce<number>((soma, valor) => soma + (valor ?? 0), 0);
}

function rotuloDoPluviometro(pluviometro: PluviometroDaTelaDePastagem) {
  if (pluviometro.semLeituraHaDias === null) return pluviometro.nome;
  return `${pluviometro.nome} · sem leitura há ${String(pluviometro.semLeituraHaDias)} dias`;
}

function Chuva({ conteudo }: { readonly conteudo: DadosDeAreasEChuvaDaTelaDePastagem }) {
  const [escolhido, setEscolhido] = useState(conteudo.pluviometros[0]?.id ?? '');
  const pluviometro = conteudo.pluviometros.find((item) => item.id === escolhido) ?? conteudo.pluviometros[0];
  if (pluviometro === undefined) {
    return (
      <Cartao titulo={`Chuva · ${String(conteudo.ano)}`}>
        <p className="text-sm text-muted-foreground">Nenhum pluviômetro cadastrado. Cadastre um na aba Cadastro.</p>
      </Cartao>
    );
  }
  const total = somaAte(pluviometro.anoAtual, conteudo.mesEmAndamento);
  const media = somaAte(pluviometro.mediaHistorica, conteudo.mesEmAndamento);
  const anterior = somaAte(pluviometro.anoAnterior, conteudo.mesEmAndamento);
  const variacao = media === 0 ? 0 : Math.round(((total - media) / media) * 100);
  const sinal = variacao > 0 ? '+' : '−';
  return (
    <section aria-label="Chuva" className="flex flex-col gap-4 border border-border bg-card p-4 lg:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h3 className="text-titulo-3 font-semibold">Chuva · {conteudo.ano}</h3>
          <p className="text-sm text-muted-foreground">Só registro e comparativo: não entra em nenhum cálculo.</p>
        </div>
        <FiltroPorChips
          rotulo="Pluviômetro"
          opcoes={conteudo.pluviometros.map((item) => ({ valor: item.id, rotulo: rotuloDoPluviometro(item) }))}
          valor={pluviometro.id}
          aoMudar={setEscolhido}
        />
      </div>
      <p className="flex flex-wrap items-baseline gap-x-6 gap-y-1 text-sm">
        <span>
          <span className="text-2xl font-semibold tabular-nums">{total.toLocaleString('pt-BR')}</span> mm no ano até{' '}
          {conteudo.dataDeCorte}
        </span>
        <span>
          média histórica no período <strong className="tabular-nums">{media.toLocaleString('pt-BR')} mm</strong> ·{' '}
          <span className="font-semibold text-status-warning">
            ▲ {sinal}
            {Math.abs(variacao)}%
          </span>
        </span>
        <span>
          {conteudo.ano - 1} no período <strong className="tabular-nums">{anterior.toLocaleString('pt-BR')} mm</strong>
        </span>
      </p>
      <GraficoDeChuva pluviometro={pluviometro} ano={conteudo.ano} mesEmAndamento={conteudo.mesEmAndamento} />
    </section>
  );
}

function Corpo({ conteudo }: { readonly conteudo: DadosDeAreasEChuvaDaTelaDePastagem }) {
  const [nova, setNova] = useState<'sim' | 'nao'>('nao');
  const [simulado, setSimulado] = useState<'sim' | 'nao'>('nao');
  return (
    <>
      <AreasIntegradas
        areas={conteudo.areas}
        aoNovaArea={() => {
          setNova('sim');
        }}
      />
      <Chuva conteudo={conteudo} />
      <AvisoSimulado ativo={simulado} />
      {nova === 'sim' ? (
        <Dialogo
          forma="modal"
          titulo="Nova área integrada"
          aoFechar={() => {
            setNova('nao');
          }}
          rodape={
            <>
              <Botao
                variante="secundario"
                onClick={() => {
                  setNova('nao');
                }}
              >
                Cancelar
              </Botao>
              <Botao
                onClick={() => {
                  setNova('nao');
                  setSimulado('sim');
                }}
              >
                Salvar área
              </Botao>
            </>
          }
        >
          <CampoDeTexto rotulo="Nome da área" />
          <NumeroComUnidade rotulo="Área" unidade="ha" inputMode="decimal" />
          <NumeroComUnidade rotulo="Produção" unidade="kg MS/ha" inputMode="numeric" />
        </Dialogo>
      ) : null}
    </>
  );
}

export function TelaAreasEChuva() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.pastagem.areasEChuva);
  return (
    <PaginaDaAba
      sobretitulo="Pastagem · oferta extra e registro de chuva"
      titulo="Áreas integradas e chuva"
      leitura={leitura}
    >
      {(conteudo) => <Corpo conteudo={conteudo} />}
    </PaginaDaAba>
  );
}
