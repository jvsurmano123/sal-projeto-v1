import type { OrigemDaPremissa, PastosNaConta } from '@central/aplicacao';
import { Botao } from '@central/ui';
import type { ReactNode } from 'react';
import { inteiro, mesPorExtenso, percentual } from '../exibicao.ts';
import { EditorDasPremissasDaFazenda, type PropsDoEditorDasPremissas } from './EditorDasPremissasDaFazenda.tsx';

const TEXTO_DA_ORIGEM: Readonly<Record<OrigemDaPremissa, string>> = {
  padrao_maxima: 'padrão Máxima',
  ajuste_da_fazenda: 'ajuste da fazenda',
};

function origemDe(...origens: ReadonlyArray<OrigemDaPremissa>): OrigemDaPremissa {
  return origens.includes('ajuste_da_fazenda') ? 'ajuste_da_fazenda' : 'padrao_maxima';
}

function Celula({
  rotulo,
  valor,
  detalhe,
}: {
  readonly rotulo: string;
  readonly valor: string;
  readonly detalhe: ReactNode;
}) {
  return (
    <div className="flex min-w-[180px] grow basis-0 flex-col gap-0.5 border-r border-border px-5 py-3 last:border-r-0">
      <dt className="text-xs leading-4 text-muted-foreground">{rotulo}</dt>
      <dd className="text-base leading-5 font-semibold text-foreground tabular-nums">{valor}</dd>
      <dd className="text-xs leading-4 text-muted-foreground">{detalhe}</dd>
    </div>
  );
}

function Origem({ origem }: { readonly origem: OrigemDaPremissa }) {
  return (
    <span className={origem === 'ajuste_da_fazenda' ? 'font-semibold text-status-warning' : undefined}>
      {TEXTO_DA_ORIGEM[origem]}
    </span>
  );
}

function detalheDosPastos(pastos: PastosNaConta): string {
  const fora = pastos.total - pastos.naConta;
  const partes = [
    fora > 0 ? `${inteiro(fora)} sem parâmetros ficam fora` : '',
    pastos.comVedacao > 0 ? `${inteiro(pastos.comVedacao)} vedados saem pelas datas` : '',
  ].filter((parte) => parte !== '');
  return partes.length === 0 ? 'todos os pastos na conta' : partes.join(' · ');
}

export type PropsDasPremissasDaFazenda = Omit<PropsDoEditorDasPremissas, 'aoCancelar'> & {
  readonly pastos: PastosNaConta;
  readonly diasDasAguas: number;
  readonly podeAjustar: boolean;
  readonly editando: boolean;
  readonly aoAbrirEdicao: () => void;
  readonly aoCancelar: () => void;
};

function Leitura({
  premissas,
  pastos,
  diasDasAguas,
}: Pick<PropsDasPremissasDaFazenda, 'premissas' | 'pastos' | 'diasDasAguas'>) {
  const oferta = origemDe(premissas.ofertaDeForragemNasAguas.origem, premissas.ofertaDeForragemNaSeca.origem);
  const silagem = origemDe(premissas.materiaSecaDaSilagem.origem, premissas.toneladasDeSilagemPorHectare.origem);
  return (
    <dl className="m-0 flex flex-wrap border-t border-border">
      <Celula
        rotulo="Oferta de forragem"
        valor={`${percentual(premissas.ofertaDeForragemNasAguas.valor)} águas · ${percentual(premissas.ofertaDeForragemNaSeca.valor)} seca`}
        detalhe={<Origem origem={oferta} />}
      />
      <Celula
        rotulo="Consumo"
        valor={`${percentual(premissas.consumoDoPesoVivo.valor)} do peso vivo`}
        detalhe={<Origem origem={premissas.consumoDoPesoVivo.origem} />}
      />
      <Celula
        rotulo="Águas começam em"
        valor={`${mesPorExtenso(premissas.mesDeInicioDasAguas.valor)} · ${inteiro(diasDasAguas)} dias`}
        detalhe={<Origem origem={premissas.mesDeInicioDasAguas.origem} />}
      />
      <Celula
        rotulo="Silagem de referência"
        valor={`${percentual(premissas.materiaSecaDaSilagem.valor, 0)} MS · ${inteiro(premissas.toneladasDeSilagemPorHectare.valor)} t/ha`}
        detalhe={<Origem origem={silagem} />}
      />
      <Celula
        rotulo="Pastos na conta"
        valor={`${inteiro(pastos.naConta)} de ${inteiro(pastos.total)}`}
        detalhe={detalheDosPastos(pastos)}
      />
    </dl>
  );
}

export function PremissasDaFazenda(props: PropsDasPremissasDaFazenda) {
  const { premissas, podeAjustar, editando } = props;
  return (
    <section aria-labelledby="titulo-das-premissas" className="flex flex-col border border-border bg-card">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 pt-4 pb-3">
        <h3 id="titulo-das-premissas" className="text-titulo-3 font-semibold text-foreground">
          Premissas desta versão
        </h3>
        {podeAjustar && !editando ? (
          <Botao variante="texto" onClick={props.aoAbrirEdicao}>
            Editar parâmetros de manejo
          </Botao>
        ) : null}
      </div>
      {premissas.justificativaDoAjuste === null ? null : (
        <p className="px-5 pb-3 text-[13px] leading-[18px] text-muted-foreground">
          Ajuste da fazenda: {premissas.justificativaDoAjuste}
        </p>
      )}
      {editando ? (
        <EditorDasPremissasDaFazenda
          premissas={premissas}
          salvando={props.salvando}
          erro={props.erro}
          aoSalvar={props.aoSalvar}
          aoCancelar={props.aoCancelar}
        />
      ) : null}
      <Leitura premissas={premissas} pastos={props.pastos} diasDasAguas={props.diasDasAguas} />
    </section>
  );
}
