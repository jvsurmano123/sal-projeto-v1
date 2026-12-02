import type { LotacaoParaATela } from '@central/aplicacao';
import type { Epoca } from '@central/dominio';
import { Download, Search } from 'lucide-react';
import { useState } from 'react';
import { plural } from '../exibicao.ts';
import { baixarPlanilha, nomeDaPlanilha, planilhaDaLotacao } from '../exportacao.ts';
import { cabecasDoPasto, filtrarPastos, type TextosPorPasto } from '../pastosDaTabela.ts';
import { LinhaDoPasto, type ModoDaRecomendacao } from './LinhaDoPasto.tsx';
import { CartaoDoPasto } from './CartaoDoPasto.tsx';
import { LinhaDaFazenda } from './LinhaDaFazenda.tsx';

export type PropsDaTabelaDosPastos = {
  readonly lotacao: LotacaoParaATela;
  readonly modo: ModoDaRecomendacao;
  readonly textos: TextosPorPasto;
  readonly aoEscrever: (pastoId: string, texto: string) => void;
  readonly largura: 'celular' | 'pc';
};

const CABECALHO = 'px-1.5 py-2.5 align-bottom text-xs leading-4 font-semibold text-foreground';

function CabecalhoDoSuporte({ epoca, coluna }: { readonly epoca: Epoca; readonly coluna: Epoca }) {
  const atual = epoca === coluna;
  const cor = coluna === 'aguas' ? 'text-status-info' : 'text-status-warning';
  return (
    <th scope="col" className={`${CABECALHO} w-[116px] text-right`}>
      <span
        className={`block ${atual ? cor : ''}`}
      >{`Suporte ${coluna === 'aguas' ? 'águas' : 'seca'}${atual ? ' ●' : ''}`}</span>
      <span className="block font-normal text-muted-foreground">kg PV/ha · UA/ha</span>
    </th>
  );
}

function BarraDaTabela(props: {
  readonly busca: string;
  readonly aoBuscar: (busca: string) => void;
  readonly soForaDaFaixa: 'sim' | 'nao';
  readonly aoAlternar: () => void;
  readonly contagem: string;
  readonly aoExportar: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3">
      <label className="flex h-11 w-full items-center md:h-9 md:w-[260px] md:shrink-0 gap-2 border border-input bg-card px-3 focus-within:border-foreground">
        <Search aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        <span className="sr-only">Buscar pasto</span>
        <input
          type="search"
          value={props.busca}
          onChange={(evento) => {
            props.aoBuscar(evento.target.value);
          }}
          placeholder="Buscar pasto"
          className="w-full bg-transparent text-sm leading-[18px] text-foreground outline-none placeholder:text-muted-foreground"
        />
      </label>
      <button
        type="button"
        aria-pressed={props.soForaDaFaixa === 'sim'}
        onClick={props.aoAlternar}
        className={`flex h-8 items-center rounded-[3px] px-3 text-[13px] leading-4 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${props.soForaDaFaixa === 'sim' ? 'bg-foreground text-background' : 'border border-input text-foreground hover:bg-secondary'}`}
      >
        {props.soForaDaFaixa === 'sim' ? 'Só fora da faixa ✕' : 'Só fora da faixa'}
      </button>
      <span className="hidden grow md:block" />
      <p className="text-[13px] leading-4 text-muted-foreground tabular-nums">{props.contagem}</p>
      <button
        type="button"
        onClick={props.aoExportar}
        className="flex h-11 items-center gap-2 border border-input bg-card px-4 text-sm leading-[18px] font-medium text-foreground hover:border-foreground hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:h-9"
      >
        <Download aria-hidden="true" className="size-4" />
        Exportar
      </button>
    </div>
  );
}

function CabecalhoDaTabela({ epoca }: { readonly epoca: Epoca }) {
  return (
    <thead className="bg-secondary">
      <tr>
        <th scope="col" className={`${CABECALHO} w-[198px] pl-4 text-left`}>
          Pasto
        </th>
        <th scope="col" className={`${CABECALHO} w-[68px] text-right`}>
          AEE ha
        </th>
        <CabecalhoDoSuporte epoca={epoca} coluna="aguas" />
        <CabecalhoDoSuporte epoca={epoca} coluna="seca" />
        <th scope="col" className={`${CABECALHO} w-[116px] text-right`}>
          <span className="block">Carga</span>
          <span className="block font-normal text-muted-foreground">kg PV/ha · UA/ha</span>
        </th>
        <th scope="col" className={`${CABECALHO} w-[162px] text-left`}>
          Carga ÷ suporte
        </th>
        <th scope="col" className={`${CABECALHO} w-[72px] text-right`}>
          Saldo cab
        </th>
        <th scope="col" className={`${CABECALHO} pr-4 text-left`}>
          Recomendação do consultor
        </th>
      </tr>
    </thead>
  );
}

function cadastroDo(lotacao: LotacaoParaATela, pastoId: string) {
  return lotacao.cadastro.pastos.find((pasto) => pasto.pastoId === pastoId);
}

export function TabelaDosPastos({ lotacao, modo, textos, aoEscrever, largura }: PropsDaTabelaDosPastos) {
  const [busca, setBusca] = useState('');
  const [soForaDaFaixa, setSoForaDaFaixa] = useState<'sim' | 'nao'>('nao');
  const { epoca } = lotacao.referencia;
  const visiveis = filtrarPastos(lotacao.pastos, { busca, soForaDaFaixa });
  const cabecas = lotacao.pastos.reduce((total, pasto) => total + cabecasDoPasto(pasto), 0);
  return (
    <section aria-label="Lotação por pasto" className="flex flex-col border border-border bg-card">
      <BarraDaTabela
        busca={busca}
        aoBuscar={setBusca}
        soForaDaFaixa={soForaDaFaixa}
        aoAlternar={() => {
          setSoForaDaFaixa((atual) => (atual === 'sim' ? 'nao' : 'sim'));
        }}
        contagem={`${plural(lotacao.pastos.length, 'pasto', 'pastos')} · ${plural(cabecas, 'cab', 'cab')}`}
        aoExportar={() => {
          baixarPlanilha(nomeDaPlanilha(lotacao), planilhaDaLotacao(lotacao, textos));
        }}
      />
      {largura === 'celular' ? (
        <ul aria-label="Pastos" className="flex flex-col gap-3 p-3">
          {visiveis.map((pasto) => (
            <CartaoDoPasto
              key={pasto.pastoId}
              pasto={pasto}
              cadastro={cadastroDo(lotacao, pasto.pastoId)}
              epoca={epoca}
              modo={modo}
              texto={textos[pasto.pastoId] ?? ''}
              aoEscrever={aoEscrever}
            />
          ))}
        </ul>
      ) : (
        <table className="w-full table-fixed border-collapse">
          <caption className="sr-only">{`Lotação por pasto ${epoca === 'aguas' ? 'nas águas' : 'na seca'}`}</caption>
          <CabecalhoDaTabela epoca={epoca} />
          <tbody>
            {visiveis.map((pasto) => (
              <LinhaDoPasto
                key={pasto.pastoId}
                pasto={pasto}
                cadastro={cadastroDo(lotacao, pasto.pastoId)}
                epoca={epoca}
                modo={modo}
                texto={textos[pasto.pastoId] ?? ''}
                aoEscrever={aoEscrever}
              />
            ))}
          </tbody>
          <LinhaDaFazenda lotacao={lotacao} visiveis={visiveis.length} />
        </table>
      )}
    </section>
  );
}
