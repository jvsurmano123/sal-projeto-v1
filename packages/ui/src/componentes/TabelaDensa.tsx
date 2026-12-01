import { ArrowDown, ArrowUp, Search } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { filtrarLinhas, ordenarLinhas, type Direcao, type ValorOrdenavel } from './ordenarLinhas';

export const noPaper = '01 · Design system/07 · Componentes · Dados/Tabela densa' as const;

export type ColunaDaTabela<Linha> = {
  id: string;
  titulo: string;
  tipo: 'texto' | 'numero';
  celula: (linha: Linha) => ReactNode;
  ordenarPor?: (linha: Linha) => ValorOrdenavel;
};

type Ordem = { coluna: string; direcao: Direcao };

type PropsDaTabelaDensa<Linha> = {
  rotulo: string;
  colunas: readonly ColunaDaTabela<Linha>[];
  linhas: readonly Linha[];
  chaveDaLinha: (linha: Linha) => string;
  busca: { rotulo: string; textoDaLinha: (linha: Linha) => string };
  contador: (linhas: readonly Linha[]) => string;
  vazio: string;
  total?: (linhas: readonly Linha[]) => Readonly<Partial<Record<string, ReactNode>>>;
  acoes?: ReactNode;
  situacao?: 'pronta' | 'carregando';
};

const LINHAS_DO_ESQUELETO = ['a', 'b', 'c', 'd', 'e'];

const ALINHAMENTO = { texto: 'text-left', numero: 'text-right tabular-nums' } as const;

const CELULA = 'h-9 px-3 py-0 font-body text-sm leading-[18px] whitespace-nowrap';

function ariaSort<Linha>(coluna: ColunaDaTabela<Linha>, ordem: Ordem | undefined) {
  if (!coluna.ordenarPor) return undefined;
  if (ordem?.coluna !== coluna.id) return 'none';
  return ordem.direcao === 'crescente' ? 'ascending' : 'descending';
}

function proximaOrdem(atual: Ordem | undefined, coluna: string): Ordem {
  if (atual?.coluna === coluna && atual.direcao === 'crescente') return { coluna, direcao: 'decrescente' };
  return { coluna, direcao: 'crescente' };
}

function aplicarOrdem<Linha>(
  linhas: readonly Linha[],
  colunas: readonly ColunaDaTabela<Linha>[],
  ordem: Ordem | undefined,
) {
  const ordenarPor = colunas.find((coluna) => coluna.id === ordem?.coluna)?.ordenarPor;
  if (!ordem || !ordenarPor) return linhas;
  return ordenarLinhas(linhas, ordenarPor, ordem.direcao);
}

function SetaDaOrdem({ direcao }: { direcao: Direcao | undefined }) {
  if (direcao === 'crescente') return <ArrowUp aria-hidden="true" className="size-3.5" />;
  if (direcao === 'decrescente') return <ArrowDown aria-hidden="true" className="size-3.5" />;
  return null;
}

function Cabecalho<Linha>({
  coluna,
  ordem,
  aoOrdenar,
}: {
  coluna: ColunaDaTabela<Linha>;
  ordem: Ordem | undefined;
  aoOrdenar: (coluna: string) => void;
}) {
  const classes = `${CELULA} bg-secondary text-xs leading-4 font-semibold text-muted-foreground ${ALINHAMENTO[coluna.tipo]}`;
  const direcao = ordem?.coluna === coluna.id ? ordem.direcao : undefined;
  return (
    <th scope="col" aria-sort={ariaSort(coluna, ordem)} className={classes}>
      {coluna.ordenarPor ? (
        <button
          type="button"
          onClick={() => {
            aoOrdenar(coluna.id);
          }}
          className="inline-flex cursor-pointer items-center gap-1 font-semibold hover:text-foreground"
        >
          {coluna.titulo}
          <SetaDaOrdem direcao={direcao} />
        </button>
      ) : (
        coluna.titulo
      )}
    </th>
  );
}

function Celula<Linha>({
  coluna,
  indice,
  children,
}: {
  coluna: ColunaDaTabela<Linha>;
  indice: number;
  children: ReactNode;
}) {
  const classes = `${CELULA} ${ALINHAMENTO[coluna.tipo]}`;
  if (indice === 0) {
    return (
      <th scope="row" className={`${classes} font-medium`}>
        {children}
      </th>
    );
  }
  return <td className={classes}>{children}</td>;
}

function LinhasDoEsqueleto({ colunas }: { colunas: number }) {
  return LINHAS_DO_ESQUELETO.map((chave) => (
    <tr key={chave} className="border-t border-border">
      <td colSpan={colunas} className="h-9 px-3">
        <span className="block h-3 w-full animate-pulse bg-secondary [animation-duration:1.5s] motion-reduce:animate-none" />
      </td>
    </tr>
  ));
}

function LinhaDeTotal<Linha>({
  colunas,
  total,
}: {
  colunas: readonly ColunaDaTabela<Linha>[];
  total: Readonly<Partial<Record<string, ReactNode>>>;
}) {
  return (
    <tfoot>
      <tr className="border-t border-foreground font-semibold">
        {colunas.map((coluna, indice) => (
          <Celula key={coluna.id} coluna={coluna} indice={indice}>
            {indice === 0 ? 'Total' : total[coluna.id]}
          </Celula>
        ))}
      </tr>
    </tfoot>
  );
}

function BarraDaTabela({
  busca,
  termo,
  aoBuscar,
  contador,
  acoes,
}: {
  busca: string;
  termo: string;
  aoBuscar: (termo: string) => void;
  contador: string;
  acoes: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <label className="flex h-9 w-70 shrink-0 items-center gap-2 border border-input bg-card px-2.5 focus-within:border-foreground focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring">
        <Search aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        <input
          type="search"
          aria-label={busca}
          placeholder={busca}
          value={termo}
          onChange={(evento) => {
            aoBuscar(evento.target.value);
          }}
          className="min-w-0 flex-1 bg-transparent font-body text-sm leading-[18px] text-foreground placeholder:text-muted-foreground focus-visible:outline-none"
        />
      </label>
      <div className="flex items-center gap-2">
        <span role="status" className="font-body text-[13px] leading-4 text-muted-foreground">
          {contador}
        </span>
        {acoes}
      </div>
    </div>
  );
}

function CorpoDaTabela<Linha>({
  colunas,
  linhas,
  chaveDaLinha,
  vazio,
}: Pick<PropsDaTabelaDensa<Linha>, 'colunas' | 'linhas' | 'chaveDaLinha' | 'vazio'>) {
  if (linhas.length === 0) {
    return (
      <tr className="border-t border-border">
        <td colSpan={colunas.length} className={`${CELULA} text-muted-foreground`}>
          {vazio}
        </td>
      </tr>
    );
  }
  return linhas.map((linha) => (
    <tr key={chaveDaLinha(linha)} className="border-t border-border transition-colors duration-150 hover:bg-secondary">
      {colunas.map((coluna, indice) => (
        <Celula key={coluna.id} coluna={coluna} indice={indice}>
          {coluna.celula(linha)}
        </Celula>
      ))}
    </tr>
  ));
}

export function TabelaDensa<Linha>(props: PropsDaTabelaDensa<Linha>) {
  const { rotulo, colunas, linhas, chaveDaLinha, busca, contador, vazio, total, acoes, situacao = 'pronta' } = props;
  const [termo, setTermo] = useState('');
  const [ordem, setOrdem] = useState<Ordem | undefined>(undefined);
  const visiveis = aplicarOrdem(filtrarLinhas(linhas, busca.textoDaLinha, termo), colunas, ordem);
  const carregando = situacao === 'carregando';
  return (
    <div className="flex flex-col gap-3">
      <BarraDaTabela
        busca={busca.rotulo}
        termo={termo}
        aoBuscar={setTermo}
        contador={carregando ? 'Carregando…' : contador(visiveis)}
        acoes={acoes}
      />
      <div className="overflow-x-auto border border-border bg-card">
        <table aria-label={rotulo} aria-busy={carregando} className="w-full border-collapse text-foreground">
          <thead>
            <tr>
              {colunas.map((coluna) => (
                <Cabecalho
                  key={coluna.id}
                  coluna={coluna}
                  ordem={ordem}
                  aoOrdenar={(id) => {
                    setOrdem((atual) => proximaOrdem(atual, id));
                  }}
                />
              ))}
            </tr>
          </thead>
          <tbody>
            {carregando ? (
              <LinhasDoEsqueleto colunas={colunas.length} />
            ) : (
              <CorpoDaTabela colunas={colunas} linhas={visiveis} chaveDaLinha={chaveDaLinha} vazio={vazio} />
            )}
          </tbody>
          {total && !carregando && visiveis.length > 0 ? (
            <LinhaDeTotal colunas={colunas} total={total(visiveis)} />
          ) : null}
        </table>
      </div>
    </div>
  );
}
