import type { DadosDasEntregasDaTelaDeDocumentos, EntregaDaTelaDeDocumentos } from '@central/aplicacao';
import { useState } from 'react';
import { ChipDeFiltro } from '../../cliente/index.ts';
import type { AcoesDoLink } from './CelulaDoLink.tsx';
import { TabelaDeEntregas } from './TabelaDeEntregas.tsx';
import { VersoesDaEntrega } from './VersoesDaEntrega.tsx';

type Filtro = 'todas' | 'mudou' | 'nao-vista';

function Chip(props: {
  readonly ativo: Filtro;
  readonly valor: Filtro;
  readonly aoEscolher: (valor: Filtro) => void;
  readonly children: string;
}) {
  const ativo = props.ativo === props.valor;
  return (
    <ChipDeFiltro
      ativo={ativo ? 'sim' : 'nao'}
      aoClicar={() => {
        props.aoEscolher(props.valor);
      }}
    >
      {props.children}
      {ativo ? <span aria-hidden="true"> ✕</span> : null}
    </ChipDeFiltro>
  );
}

export function CorpoDasEntregas(props: {
  readonly conteudo: DadosDasEntregasDaTelaDeDocumentos;
  readonly aoEmitir: () => void;
  readonly aoGerarPdf: (linha: EntregaDaTelaDeDocumentos) => void;
  readonly acoesDoLink: AcoesDoLink;
}) {
  const { conteudo } = props;
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const mudaram = conteudo.entregas.filter((linha) => linha.situacao === 'mudou').length;
  const visiveis = conteudo.entregas.filter((linha) => {
    if (filtro === 'mudou') return linha.situacao === 'mudou';
    return filtro === 'nao-vista' ? linha.aberturas.quantidade === 0 : true;
  });
  return (
    <>
      <div role="group" aria-label="Filtro das entregas" className="flex flex-wrap items-center gap-2">
        <Chip ativo={filtro} valor="todas" aoEscolher={setFiltro}>
          Todas
        </Chip>
        <Chip ativo={filtro} valor="mudou" aoEscolher={setFiltro}>
          {`Mudou após a entrega · ${String(mudaram)}`}
        </Chip>
        <Chip ativo={filtro} valor="nao-vista" aoEscolher={setFiltro}>
          Não aberta
        </Chip>
        <span className="pl-2 text-[13px] leading-4 text-muted-foreground">
          {`${String(conteudo.totalNoAno)} entregas em ${String(conteudo.ano)}`}
        </span>
      </div>
      <TabelaDeEntregas
        entregas={visiveis}
        aoEmitir={props.aoEmitir}
        aoGerarPdf={props.aoGerarPdf}
        acoesDoLink={props.acoesDoLink}
      />
      <VersoesDaEntrega rascunho={conteudo.rascunho} aoComparar={props.aoEmitir} />
    </>
  );
}
