import type { PastoDaLista, RetiroDaLista } from '@central/aplicacao';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { comSinal, numero, percentual, plural } from './formatos.ts';
import { SeloDaFaixa, SeloDoPasto } from './SeloDaLotacao.tsx';
import { CaixaDeTodos, CaixaDoPasto, type SelecaoDosPastos } from './SelecaoDosPastos.tsx';

const CABECALHO = 'px-0 py-2.5 text-xs leading-4 font-semibold text-foreground';
const CELULA = 'px-0 text-sm leading-5 tabular-nums text-foreground';

const COLUNAS = 9;

const COR_DO_SALDO = {
  verde: 'text-status-ok',
  amarelo: 'text-status-warning',
  vermelho: 'text-status-danger',
} as const;

function LotesDoPasto({ pasto }: { readonly pasto: PastoDaLista }) {
  if (pasto.lotes.length === 0) return <span className="text-muted-foreground">—</span>;
  const cabecas = pasto.lotes.reduce((total, lote) => total + lote.cabecas, 0);
  const semPesagem =
    pasto.lotacao.situacao === 'calculada' &&
    pasto.lotacao.lotacao.situacao === 'ocupado' &&
    pasto.lotacao.lotacao.carga.origem === 'estimado';
  return (
    <span className={semPesagem ? 'text-xs' : undefined}>
      {pasto.lotes.map((lote) => lote.nome).join(', ')} · {numero(cabecas)} cab{semPesagem ? ' · sem pesagem' : ''}
    </span>
  );
}

function SaldoDoPasto({ pasto }: { readonly pasto: PastoDaLista }) {
  const { lotacao } = pasto;
  if (lotacao.situacao !== 'calculada' || lotacao.lotacao.situacao !== 'ocupado') {
    return <span className="text-muted-foreground">—</span>;
  }
  const { saldoEmCabecas, classificacao } = lotacao.lotacao;
  const prefixo = saldoEmCabecas.origem === 'estimado' ? '≈ ' : '';
  return (
    <span className={`font-semibold ${COR_DO_SALDO[classificacao.faixa]}`}>
      {prefixo}
      {comSinal(saldoEmCabecas.cabecas)}
    </span>
  );
}

function LinhaDoPasto({
  pasto,
  endereco,
  selecao,
}: {
  readonly pasto: PastoDaLista;
  readonly endereco: string;
  readonly selecao: SelecaoDosPastos;
}) {
  const navegar = useNavigate();
  const fracao = pasto.cadastro?.fracaoDeAreaEfetiva;
  return (
    <tr
      className="h-11 cursor-pointer border-t border-border transition-colors duration-150 hover:bg-secondary"
      onClick={() => {
        void navegar(endereco);
      }}
    >
      <CaixaDoPasto pasto={pasto} selecao={selecao} />
      <th scope="row" className={`${CELULA} text-left font-semibold`}>
        <Link
          to={endereco}
          className="hover:underline"
          onClick={(evento) => {
            evento.stopPropagation();
          }}
        >
          {pasto.nome}
        </Link>
      </th>
      <td className={CELULA}>{pasto.forrageira?.nome ?? <span className="text-muted-foreground">—</span>}</td>
      <td className={`${CELULA} text-right`}>{numero(pasto.areaFormada, 1)}</td>
      <td className={`${CELULA} text-right`}>{fracao === undefined ? '—' : percentual(fracao)}</td>
      <td className={`${CELULA} pl-3`}>
        <LotesDoPasto pasto={pasto} />
      </td>
      <td className={CELULA}>
        <SeloDoPasto pasto={pasto} />
      </td>
      <td className={`${CELULA} text-right`}>
        <SaldoDoPasto pasto={pasto} />
      </td>
      <td className={`${CELULA} pr-4 text-right`}>{numero(pasto.cochos)}</td>
    </tr>
  );
}

function ResumoDoRetiro({ retiro }: { readonly retiro: RetiroDaLista }) {
  const { lotacao } = retiro;
  const area = lotacao.ok ? `${numero(lotacao.valor.areaEfetivaEmUso)} ha efetivos · ` : '';
  const cabecas = lotacao.ok ? lotacao.valor.cabecas : 0;
  return (
    <>
      <span className="text-[13px] leading-4 text-muted-foreground tabular-nums">
        {plural(retiro.pastos.length, 'pasto', 'pastos')} · {area}
        {numero(cabecas)} cab
      </span>
      <span className="flex-1" />
      {lotacao.ok ? <SeloDaFaixa classificacao={lotacao.valor.classificacao} relacao={lotacao.valor.relacao} /> : null}
    </>
  );
}

function GrupoDoRetiro(props: {
  readonly retiro: RetiroDaLista;
  readonly enderecoDoPasto: (pastoId: string) => string;
  readonly selecao: SelecaoDosPastos;
}) {
  const [aberto, setAberto] = useState(true);
  const { retiro } = props;
  const Seta = aberto ? ChevronDown : ChevronRight;
  return (
    <tbody>
      <tr className="border-t border-border bg-background">
        <td colSpan={COLUNAS} className="px-4 py-2.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-expanded={aberto}
              onClick={() => {
                setAberto(!aberto);
              }}
              className="inline-flex items-center gap-1 text-sm leading-[18px] font-semibold text-foreground"
            >
              <Seta aria-hidden="true" className="size-4" />
              Retiro {retiro.nome}
            </button>
            <ResumoDoRetiro retiro={retiro} />
          </div>
        </td>
      </tr>
      {aberto
        ? retiro.pastos.map((pasto) => (
            <LinhaDoPasto
              key={pasto.pastoId}
              pasto={pasto}
              endereco={props.enderecoDoPasto(pasto.pastoId)}
              selecao={props.selecao}
            />
          ))
        : null}
    </tbody>
  );
}

function CabecalhoDaLista({
  retiros,
  selecao,
}: {
  readonly retiros: ReadonlyArray<RetiroDaLista>;
  readonly selecao: SelecaoDosPastos;
}) {
  return (
    <thead className="bg-secondary">
      <tr>
        <CaixaDeTodos retiros={retiros} selecao={selecao} />
        <th scope="col" className={`${CABECALHO} text-left`}>
          Pasto
        </th>
        <th scope="col" className={`${CABECALHO} text-left`}>
          Forrageira
        </th>
        <th scope="col" className={`${CABECALHO} text-right`}>
          Área ha
        </th>
        <th scope="col" className={`${CABECALHO} text-right`}>
          AEE %
        </th>
        <th scope="col" className={`${CABECALHO} pl-3 text-left`}>
          Lote · cabeças
        </th>
        <th scope="col" className={`${CABECALHO} text-left`}>
          Carga ÷ suporte
        </th>
        <th scope="col" className={`${CABECALHO} text-right`}>
          Saldo cab
        </th>
        <th scope="col" className={`${CABECALHO} pr-4 text-right`}>
          Cochos
        </th>
      </tr>
    </thead>
  );
}

function RodapeDaLista(props: {
  readonly mostrando: number;
  readonly total: number;
  readonly quantos: number;
  readonly aoExcluir: () => void;
}) {
  const { quantos } = props;
  return (
    <div className="flex items-center gap-4 border-t border-border px-4 py-2">
      <p className="grow text-[13px] leading-4 text-muted-foreground">
        Mostrando {numero(props.mostrando)} de {plural(props.total, 'pasto', 'pastos')}. Clicar na linha abre o pasto.
      </p>
      <button
        type="button"
        disabled={quantos === 0}
        onClick={props.aoExcluir}
        className="h-11 px-2 text-[13px] leading-4 font-medium text-destructive hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50"
      >
        {quantos === 0 ? 'Excluir selecionados' : `Excluir selecionados (${String(quantos)})`}
      </button>
    </div>
  );
}

export function ListaDePastos(props: {
  readonly retiros: ReadonlyArray<RetiroDaLista>;
  readonly mostrando: number;
  readonly total: number;
  readonly enderecoDoPasto: (pastoId: string) => string;
  readonly selecao: SelecaoDosPastos;
  readonly aoExcluir: () => void;
}) {
  const quantos = props.selecao.selecionados.size;
  return (
    <div className="flex flex-col border border-border bg-card">
      <table className="w-full border-collapse font-body">
        <caption className="sr-only">Pastos por retiro</caption>
        <colgroup>
          <col className="w-11" />
          <col className="w-[150px]" />
          <col className="w-[132px]" />
          <col className="w-[76px]" />
          <col className="w-[68px]" />
          <col />
          <col className="w-[162px]" />
          <col className="w-[84px]" />
          <col className="w-[72px]" />
        </colgroup>
        <CabecalhoDaLista retiros={props.retiros} selecao={props.selecao} />
        {props.retiros.map((retiro) => (
          <GrupoDoRetiro
            key={retiro.retiroId}
            retiro={retiro}
            enderecoDoPasto={props.enderecoDoPasto}
            selecao={props.selecao}
          />
        ))}
      </table>
      <RodapeDaLista mostrando={props.mostrando} total={props.total} quantos={quantos} aoExcluir={props.aoExcluir} />
    </div>
  );
}
