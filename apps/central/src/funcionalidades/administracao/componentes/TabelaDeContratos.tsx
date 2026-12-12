import type { ContratoLido, FazendaDaCarteira } from '@central/aplicacao';
import { Filtros, textoEmReais, Vazio } from '../../comum';
import {
  diaCurto,
  frequenciasDoContrato,
  nomeDoCliente,
  resumoDasFazendas,
  rotuloDoPrazoDeRenovacao,
  type FiltroDoContrato,
} from '../contratos.ts';
import { ROTULO_DA_RENOVACAO } from '../textos.ts';
import { SeloDaRenovacao } from './SeloDaRenovacao.tsx';

const COLUNAS = 'lg:grid-cols-[230px_170px_120px_150px_minmax(0,1fr)]';

function filtros(diasDoAviso: number | null) {
  return [
    { valor: 'vigentes', rotulo: 'Vigentes' },
    { valor: 'perto', rotulo: rotuloDoPrazoDeRenovacao(diasDoAviso) },
    { valor: 'encerrados', rotulo: 'Encerrados' },
  ] as const;
}

type Dados = {
  readonly fazendas: ReadonlyArray<FazendaDaCarteira>;
  readonly hoje: string;
  readonly diasDoAviso: number | null;
};

function LinhaDoContrato(props: Dados & { readonly contrato: ContratoLido; readonly aoAbrir: () => void }) {
  const { contrato, fazendas } = props;
  return (
    <li className="border-t border-border">
      <button
        type="button"
        onClick={props.aoAbrir}
        className={`grid w-full gap-2 px-4 py-3 text-left hover:bg-secondary lg:min-h-14 lg:items-center lg:gap-3 ${COLUNAS}`}
      >
        <span className="flex min-w-0 flex-col">
          <span className="text-sm leading-5 font-semibold text-foreground">
            {nomeDoCliente(fazendas, contrato.clienteId)}
          </span>
          <span className="text-xs leading-4 text-muted-foreground">{resumoDasFazendas(contrato, fazendas)}</span>
        </span>
        <span className="flex flex-col text-sm leading-5 tabular-nums">
          {diaCurto(contrato.inicio)} a {diaCurto(contrato.fim)}
          <span className="text-xs leading-4 text-muted-foreground">
            {ROTULO_DA_RENOVACAO[contrato.renovacao].toLowerCase()}
          </span>
        </span>
        <span className="text-sm leading-5 tabular-nums lg:text-right">
          {contrato.mensalidade === null ? (
            <span className="text-muted-foreground">sem valor</span>
          ) : (
            textoEmReais(contrato.mensalidade)
          )}
        </span>
        <span className="flex flex-col text-sm leading-5">
          {frequenciasDoContrato(contrato, fazendas).map((linha) => (
            <span key={linha}>{linha}</span>
          ))}
        </span>
        <span className="flex">
          <SeloDaRenovacao contrato={contrato} hoje={props.hoje} diasDoAviso={props.diasDoAviso} />
        </span>
      </button>
    </li>
  );
}

function CabecalhoDaTabela() {
  const celula = 'text-xs leading-4 font-semibold text-muted-foreground';
  return (
    <div className={`hidden h-9 items-center gap-3 bg-secondary px-4 lg:grid ${COLUNAS}`}>
      <span className={celula}>Cliente · fazendas cobertas</span>
      <span className={celula}>Vigência</span>
      <span className={`${celula} text-right`}>Mensalidade</span>
      <span className={celula}>Frequência de visita</span>
      <span className={celula}>Renovação</span>
    </div>
  );
}

export function TabelaDeContratos(
  props: Dados & {
    readonly contratos: ReadonlyArray<ContratoLido>;
    readonly filtro: FiltroDoContrato;
    readonly aoFiltrar: (filtro: FiltroDoContrato) => void;
    readonly aoAbrir: (contrato: ContratoLido) => void;
  },
) {
  const total = props.contratos.length;
  return (
    <section className="flex flex-col border border-border bg-card" aria-label="Contratos">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Filtros
          rotulo="Filtrar contratos"
          opcoes={filtros(props.diasDoAviso)}
          ativo={props.filtro}
          aoMudar={props.aoFiltrar}
        />
        <span className="text-[13px] text-muted-foreground tabular-nums">
          {total === 1 ? '1 contrato' : `${String(total)} contratos`}
        </span>
      </div>
      {total === 0 ? (
        <div className="border-t border-border px-4">
          <Vazio titulo="Nenhum contrato aqui">Cadastre o primeiro contrato.</Vazio>
        </div>
      ) : (
        <CabecalhoDaTabela />
      )}
      <ul>
        {props.contratos.map((contrato) => (
          <LinhaDoContrato
            key={contrato.id}
            contrato={contrato}
            fazendas={props.fazendas}
            hoje={props.hoje}
            diasDoAviso={props.diasDoAviso}
            aoAbrir={() => {
              props.aoAbrir(contrato);
            }}
          />
        ))}
      </ul>
    </section>
  );
}
