import type { DadosDeAreasEChuvaDaTelaDePastagem, PluviometroDaTelaDePastagem } from '@central/aplicacao';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao, FiltroPorChips, PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { AreasIntegradas } from '../componentes/AreasIntegradas.tsx';
import type { Aviso } from '../componentes/avisoDaGravacao.ts';
import { FormularioDeArea } from '../componentes/FormularioDeArea.tsx';
import { FormularioDeChuva } from '../componentes/FormularioDeChuva.tsx';
import { GraficoDeChuva } from '../componentes/GraficoDeChuva.tsx';

export const prancheta = 'T-235' as const;

function somaAte(valores: readonly (number | null)[], mes: number) {
  return valores.slice(0, mes).reduce<number>((soma, valor) => soma + (valor ?? 0), 0);
}

function rotuloDoPluviometro(pluviometro: PluviometroDaTelaDePastagem) {
  if (pluviometro.semLeituraHaDias === null) return pluviometro.nome;
  return `${pluviometro.nome} · sem leitura há ${String(pluviometro.semLeituraHaDias)} dias`;
}

function AvisoDaGravacao({ aviso }: { readonly aviso: Aviso | undefined }) {
  if (aviso === undefined) return null;
  return (
    <p role="status" className={`text-sm leading-5 ${aviso.tom === 'ok' ? 'text-status-ok' : 'text-destructive'}`}>
      {aviso.texto}
    </p>
  );
}

function SemPluviometro({ ano }: { readonly ano: number }) {
  return (
    <Cartao titulo={`Chuva · ${String(ano)}`}>
      <p className="text-sm text-muted-foreground">
        Ainda não há pluviômetro cadastrado nesta fazenda. O pluviômetro é um cadastro da estrutura da fazenda e a chuva
        fica só como registro e comparativo (D-096).
      </p>
    </Cartao>
  );
}

function CabecalhoDaChuva(props: {
  readonly conteudo: DadosDeAreasEChuvaDaTelaDePastagem;
  readonly pluviometro: PluviometroDaTelaDePastagem;
  readonly aoEscolher: (id: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex flex-col gap-1">
        <h3 className="text-titulo-3 font-semibold">Chuva · {props.conteudo.ano}</h3>
        <p className="text-sm text-muted-foreground">Só registro e comparativo: não entra em nenhum cálculo.</p>
      </div>
      <FiltroPorChips
        rotulo="Pluviômetro"
        opcoes={props.conteudo.pluviometros.map((item) => ({ valor: item.id, rotulo: rotuloDoPluviometro(item) }))}
        valor={props.pluviometro.id}
        aoMudar={props.aoEscolher}
      />
    </div>
  );
}

function ComparativoDaChuva(props: {
  readonly conteudo: DadosDeAreasEChuvaDaTelaDePastagem;
  readonly pluviometro: PluviometroDaTelaDePastagem;
}) {
  const total = somaAte(props.pluviometro.anoAtual, props.conteudo.mesEmAndamento);
  const media = somaAte(props.pluviometro.mediaHistorica, props.conteudo.mesEmAndamento);
  const anterior = somaAte(props.pluviometro.anoAnterior, props.conteudo.mesEmAndamento);
  const variacao = media === 0 ? 0 : Math.round(((total - media) / media) * 100);
  const sinal = variacao > 0 ? '+' : '−';
  return (
    <p className="flex flex-wrap items-baseline gap-x-6 gap-y-1 text-sm">
      <span>
        <span className="text-2xl font-semibold tabular-nums">{total.toLocaleString('pt-BR')}</span> mm no ano até{' '}
        {props.conteudo.dataDeCorte}
      </span>
      <span>
        média histórica no período <strong className="tabular-nums">{media.toLocaleString('pt-BR')} mm</strong> ·{' '}
        <span className="font-semibold text-status-warning">
          ▲ {sinal}
          {Math.abs(variacao)}%
        </span>
      </span>
      <span>
        {props.conteudo.ano - 1} no período{' '}
        <strong className="tabular-nums">{anterior.toLocaleString('pt-BR')} mm</strong>
      </span>
    </p>
  );
}

function Chuva({ conteudo }: { readonly conteudo: DadosDeAreasEChuvaDaTelaDePastagem }) {
  const [escolhido, setEscolhido] = useState(conteudo.pluviometros[0]?.id ?? '');
  const pluviometro = conteudo.pluviometros.find((item) => item.id === escolhido) ?? conteudo.pluviometros[0];
  if (pluviometro === undefined) return <SemPluviometro ano={conteudo.ano} />;
  return (
    <section aria-label="Chuva" className="flex flex-col gap-4 border border-border bg-card p-4 lg:p-6">
      <CabecalhoDaChuva conteudo={conteudo} pluviometro={pluviometro} aoEscolher={setEscolhido} />
      <ComparativoDaChuva conteudo={conteudo} pluviometro={pluviometro} />
      <GraficoDeChuva pluviometro={pluviometro} ano={conteudo.ano} mesEmAndamento={conteudo.mesEmAndamento} />
    </section>
  );
}

function Corpo(props: {
  readonly conteudo: DadosDeAreasEChuvaDaTelaDePastagem;
  readonly fazendaId: string;
  readonly aoGravar: () => void;
  readonly aviso: Aviso | undefined;
  readonly aoAvisar: (aviso: Aviso) => void;
}) {
  return (
    <>
      <AreasIntegradas areas={props.conteudo.areas} />
      <FormularioDeArea fazendaId={props.fazendaId} aoGravar={props.aoGravar} aoAvisar={props.aoAvisar} />
      <AvisoDaGravacao aviso={props.aviso} />
      <Chuva conteudo={props.conteudo} />
      {props.conteudo.pluviometros.length === 0 ? null : (
        <FormularioDeChuva
          conteudo={props.conteudo}
          fazendaId={props.fazendaId}
          aoGravar={props.aoGravar}
          aoAvisar={props.aoAvisar}
        />
      )}
    </>
  );
}

export function TelaAreasEChuva() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.pastagem.areasEChuva);
  const [aviso, setAviso] = useState<Aviso | undefined>(undefined);
  return (
    <PaginaDaAba
      sobretitulo="Pastagem · oferta extra e registro de chuva"
      titulo="Áreas integradas e chuva"
      leitura={leitura}
    >
      {(conteudo) => (
        <Corpo
          conteudo={conteudo}
          fazendaId={leitura.fazendaId}
          aoGravar={leitura.tentarDeNovo}
          aviso={aviso}
          aoAvisar={setAviso}
        />
      )}
    </PaginaDaAba>
  );
}
