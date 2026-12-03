import { Botao, SeloDeStatus } from '@central/ui';
import { useState } from 'react';
import { usePermissoes } from './TelaDaFazenda.tsx';
import { SobretituloDeSecao } from './CartaoDeSecao.tsx';
import type { DecisaoDaRevisao, LadoDoConflito, RevisaoDeSincronizacao } from '../tipos.ts';

export const TEXTO_DA_DECISAO: Readonly<Record<DecisaoDaRevisao, string>> = {
  A: 'ficou com A',
  B: 'ficou com B',
  dois: 'lançou os dois',
};

function Lado({ lado }: { readonly lado: LadoDoConflito }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 border border-border p-3.5 md:grow md:basis-0">
      <SobretituloDeSecao>{lado.rotulo}</SobretituloDeSecao>
      <p className="text-[15px] leading-[18px] font-semibold">{lado.valor}</p>
      <p className="text-[13px] leading-4 text-muted-foreground">{lado.quando}</p>
    </div>
  );
}

function Decisoes(props: {
  readonly revisao: RevisaoDeSincronizacao;
  readonly aoConfirmar: (decisao: DecisaoDaRevisao) => void;
}) {
  const { revisao } = props;
  const [escolhida, setEscolhida] = useState<DecisaoDaRevisao>(revisao.opcoes[0]?.decisao ?? 'dois');
  return (
    <>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm leading-[18px] font-medium">O que fazer</legend>
        {revisao.opcoes.map((opcao) => (
          <label
            key={opcao.decisao}
            className={`flex min-h-11 items-center gap-2.5 p-3 text-sm leading-[18px] ${opcao.decisao === escolhida ? 'border-2 border-primary' : 'border border-input'}`}
          >
            <input
              type="radio"
              name={`decisao-${revisao.id}`}
              checked={opcao.decisao === escolhida}
              onChange={() => {
                setEscolhida(opcao.decisao);
              }}
              className="size-[18px] shrink-0 accent-primary"
            />
            <span>
              {opcao.destaque === null ? null : <span className="font-semibold">{opcao.destaque} </span>}
              {opcao.texto}
            </span>
          </label>
        ))}
      </fieldset>
      <div className="flex flex-col items-start justify-between gap-3 border-t border-border pt-3 md:flex-row md:items-center">
        <p className="text-xs leading-4 text-muted-foreground">
          Fica registrado quem resolveu e quando. Também pode resolver: {revisao.quemTambemResolve}.
        </p>
        <Botao
          className="shrink-0"
          onClick={() => {
            props.aoConfirmar(escolhida);
          }}
        >
          Confirmar decisão
        </Botao>
      </div>
    </>
  );
}

export function PainelDaRevisao(props: {
  readonly revisao: RevisaoDeSincronizacao;
  readonly decisao: DecisaoDaRevisao | undefined;
  readonly aoConfirmar: (decisao: DecisaoDaRevisao) => void;
}) {
  const { revisao, decisao } = props;
  const { fazenda } = usePermissoes();
  const podeResolver = fazenda.papel === 'admin';
  return (
    <section
      aria-label={revisao.tituloDaPrevia}
      className="flex min-w-0 grow flex-col gap-4 border border-border bg-card px-4 py-5 md:px-6 lg:basis-0"
    >
      <header className="flex items-center justify-between gap-2">
        <h2 className="font-display text-titulo-2 font-semibold">{revisao.tituloDaPrevia}</h2>
        {decisao === undefined ? (
          <SeloDeStatus estado="conflict" palavra="Pede decisão" />
        ) : (
          <SeloDeStatus estado="ok" palavra="Resolvido" />
        )}
      </header>
      <p className="text-sm leading-[18px] text-muted-foreground">
        Antes dos dois lançamentos: <span className="font-semibold text-foreground">{revisao.antesValor}</span>{' '}
        {revisao.antesLocal}.
      </p>
      <div className="flex flex-col gap-3 md:flex-row">
        <Lado lado={revisao.ladoA} />
        <Lado lado={revisao.ladoB} />
      </div>
      <p className="border-l-3 border-status-warning bg-status-warning-soft px-3.5 py-3 text-sm leading-5">
        {revisao.impacto}
      </p>
      {decisao !== undefined ? (
        <p className="text-sm font-medium">Resolvido por você: {TEXTO_DA_DECISAO[decisao]}.</p>
      ) : null}
      {decisao === undefined && !podeResolver ? (
        <p className="text-sm text-muted-foreground">Quem decide é o dono (admin) ou o consultor responsável.</p>
      ) : null}
      {decisao === undefined && podeResolver ? <Decisoes revisao={revisao} aoConfirmar={props.aoConfirmar} /> : null}
    </section>
  );
}
