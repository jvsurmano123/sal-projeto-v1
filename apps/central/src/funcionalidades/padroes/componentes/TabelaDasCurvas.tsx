import type { CurvaDeGanhoDoGrupoInformada, ErroDeCurvaDeGanho } from '@central/dominio';
import { CelulaNumerica, estadoDaCelula } from './CelulaNumerica.tsx';
import { CabecalhoDoCartao } from './Cartao.tsx';
import { ehMesDasAguas } from './FaixaDeEpocas.tsx';
import { dePercentual, emPercentual, nomeDoGrupo, siglaDoMes } from './formatos.ts';
import { LinhaSemCurva } from './LinhaSemCurva.tsx';
import { textoDaSoma } from './validacaoDoRascunho.ts';

type Curvas = ReadonlyArray<CurvaDeGanhoDoGrupoInformada>;

const GRUPOS_CONHECIDOS = ['BOI', 'GARROTE', 'BEZERRO', 'DESPONTE', 'REPASSE', 'NOVILHA'];

const MESES = Array.from({ length: 12 }, (_, indice) => indice + 1);

const LARGURA_DO_MES = 50;

const TITULO = 'shrink-0 text-xs leading-4 font-semibold text-muted-foreground';

export type PropsDaTabelaDasCurvas = {
  readonly curvas: Curvas;
  readonly base: Curvas | undefined;
  readonly invalidas: ReadonlyMap<string, ErroDeCurvaDeGanho>;
  readonly mesDeInicioDasAguas: number;
  readonly desabilitado: 'sim' | 'nao';
  readonly aoMudar: (curvas: Curvas) => void;
};

function trechosDasEpocas(mesDeInicioDasAguas: number) {
  return MESES.reduce<Array<{ readonly epoca: 'Águas' | 'Seca'; readonly meses: number }>>((trechos, mes) => {
    const epoca = ehMesDasAguas(mes, mesDeInicioDasAguas) ? 'Águas' : 'Seca';
    const ultimo = trechos.at(-1);
    if (ultimo?.epoca === epoca) return [...trechos.slice(0, -1), { epoca, meses: ultimo.meses + 1 }];
    return [...trechos, { epoca, meses: 1 }];
  }, []);
}

function FaixaDasEpocasNasCurvas({ mesDeInicioDasAguas }: { readonly mesDeInicioDasAguas: number }) {
  return (
    <div aria-hidden="true" className="flex h-6 shrink-0 px-6">
      <span className="w-[304px] shrink-0" />
      {trechosDasEpocas(mesDeInicioDasAguas).map((trecho, indice) => (
        <span
          key={`${trecho.epoca}-${String(indice)}`}
          style={{ width: `${String(trecho.meses * LARGURA_DO_MES)}px` }}
          className={`flex shrink-0 items-center justify-center text-xs leading-4 font-semibold ${trecho.epoca === 'Águas' ? 'bg-status-info-soft text-status-info' : 'bg-status-warning-soft text-status-warning'}`}
        >
          {trecho.epoca}
        </span>
      ))}
    </div>
  );
}

function CabecalhoDasCurvas() {
  return (
    <div role="row" className="flex h-9 shrink-0 items-center bg-secondary px-6">
      <span role="columnheader" className={`w-[160px] ${TITULO}`}>
        Grupo
      </span>
      <span role="columnheader" className={`w-[72px] text-right ${TITULO}`}>
        @/cab/ano
      </span>
      <span role="columnheader" className={`w-[72px] text-right ${TITULO}`}>
        Saída kg
      </span>
      {MESES.map((mes) => (
        <span role="columnheader" key={mes} className={`w-[50px] pr-1 text-right ${TITULO}`}>
          {siglaDoMes(mes)}
        </span>
      ))}
      <span role="columnheader" className={`grow basis-0 text-right ${TITULO}`}>
        Soma
      </span>
    </div>
  );
}

function SomaDaCurva({
  distribuicao,
  invalida,
}: {
  readonly distribuicao: readonly number[];
  readonly invalida: 'sim' | 'nao';
}) {
  if (invalida === 'nao') {
    return (
      <span role="cell" className="grow basis-0 text-right text-sm leading-5 font-semibold text-status-ok tabular-nums">
        {textoDaSoma(distribuicao)}
      </span>
    );
  }
  return (
    <span
      role="cell"
      className="ml-3 flex h-10 grow basis-0 items-center justify-end border-2 border-destructive bg-status-danger-soft pr-2 text-sm leading-5 font-semibold text-destructive tabular-nums"
    >
      {textoDaSoma(distribuicao)}
    </span>
  );
}

function CelulasDosMeses(props: {
  readonly nome: string;
  readonly distribuicao: readonly number[];
  readonly base: readonly number[] | undefined;
  readonly desabilitado: 'sim' | 'nao';
  readonly aoMudar: (distribuicao: readonly number[]) => void;
}) {
  return MESES.map((mes) => {
    const fracao = props.distribuicao[mes - 1] ?? Number.NaN;
    return (
      <CelulaNumerica
        key={mes}
        rotulo={`${props.nome} · ${siglaDoMes(mes)} (% do ganho do ano)`}
        valor={emPercentual(fracao)}
        casas={0}
        estado={estadoDaCelula(fracao, props.base?.[mes - 1], 'nao')}
        desabilitado={props.desabilitado}
        aoMudar={(valor) => {
          props.aoMudar(props.distribuicao.map((atual, indice) => (indice === mes - 1 ? dePercentual(valor) : atual)));
        }}
      />
    );
  });
}

function LinhaDaCurva(props: {
  readonly curva: CurvaDeGanhoDoGrupoInformada;
  readonly base: CurvaDeGanhoDoGrupoInformada | undefined;
  readonly invalida: 'sim' | 'nao';
  readonly desabilitado: 'sim' | 'nao';
  readonly aoMudar: (curva: CurvaDeGanhoDoGrupoInformada) => void;
}) {
  const { grupo, curva } = props.curva;
  const nome = nomeDoGrupo(grupo);
  const mudar = (mudanca: Partial<CurvaDeGanhoDoGrupoInformada['curva']>) => {
    props.aoMudar({ grupo, curva: { ...curva, ...mudanca } });
  };
  return (
    <div role="row" className="flex h-10 shrink-0 items-center border-t border-border px-6">
      <span role="rowheader" className="w-[160px] shrink-0 text-sm leading-5 font-semibold text-foreground">
        {nome}
      </span>
      <CelulaNumerica
        rotulo={`${nome} · arrobas por cabeça no ano`}
        valor={curva.ganhoAnualPorCabeca}
        casas={1}
        estado={estadoDaCelula(curva.ganhoAnualPorCabeca, props.base?.curva.ganhoAnualPorCabeca, 'nao')}
        desabilitado={props.desabilitado}
        className="w-[72px]"
        aoMudar={(valor) => {
          mudar({ ganhoAnualPorCabeca: valor });
        }}
      />
      <CelulaNumerica
        rotulo={`${nome} · peso de saída em kg`}
        valor={curva.pesoDeSaidaEmQuilos}
        casas={0}
        estado={estadoDaCelula(curva.pesoDeSaidaEmQuilos, props.base?.curva.pesoDeSaidaEmQuilos, 'nao')}
        desabilitado={props.desabilitado}
        className="w-[72px]"
        aoMudar={(valor) => {
          mudar({ pesoDeSaidaEmQuilos: valor });
        }}
      />
      <CelulasDosMeses
        nome={nome}
        distribuicao={curva.distribuicaoMensal}
        base={props.base?.curva.distribuicaoMensal}
        desabilitado={props.desabilitado}
        aoMudar={(distribuicaoMensal) => {
          mudar({ distribuicaoMensal });
        }}
      />
      <SomaDaCurva distribuicao={curva.distribuicaoMensal} invalida={props.invalida} />
    </div>
  );
}

export function TabelaDasCurvas(props: PropsDaTabelaDasCurvas) {
  const boi = props.curvas.find((curva) => curva.grupo === 'BOI');
  const semCurva = GRUPOS_CONHECIDOS.filter((grupo) => !props.curvas.some((curva) => curva.grupo === grupo));
  return (
    <section
      aria-label="Curvas de ganho por grupo"
      className="flex flex-col overflow-x-auto border border-border bg-card"
    >
      <div className="px-6 pt-5 pb-4">
        <CabecalhoDoCartao titulo="Curvas de ganho por grupo">
          Quanto do ganho do ano cai em cada mês. Os 12 meses somam 100%. 1 @ = 30 kg de peso vivo (D-915).
        </CabecalhoDoCartao>
      </div>
      <FaixaDasEpocasNasCurvas mesDeInicioDasAguas={props.mesDeInicioDasAguas} />
      <div role="table" aria-label="Curvas de ganho" className="flex min-w-max flex-col">
        <CabecalhoDasCurvas />
        {props.curvas.map((curva, indice) => (
          <LinhaDaCurva
            key={curva.grupo}
            curva={curva}
            base={props.base?.find((candidata) => candidata.grupo === curva.grupo)}
            invalida={props.invalidas.has(curva.grupo) ? 'sim' : 'nao'}
            desabilitado={props.desabilitado}
            aoMudar={(nova) => {
              props.aoMudar(props.curvas.map((atual, posicao) => (posicao === indice ? nova : atual)));
            }}
          />
        ))}
      </div>
      {semCurva.map((grupo) => (
        <LinhaSemCurva
          key={grupo}
          grupo={grupo}
          modelo={boi}
          desabilitado={props.desabilitado}
          aoPreencher={(nova) => {
            props.aoMudar([...props.curvas, nova]);
          }}
        />
      ))}
    </section>
  );
}
