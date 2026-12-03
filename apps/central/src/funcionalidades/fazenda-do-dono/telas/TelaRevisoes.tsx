import { Botao, SeloDeStatus } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao, Vazio } from '../../comum';
import { AvisoDeExemplo } from '../componentes/AvisoDeExemplo.tsx';
import { TelaDaFazenda, usePermissoes } from '../componentes/TelaDaFazenda.tsx';
import type { LadoDoConflito, RevisaoDeSincronizacao } from '../tipos.ts';

export const prancheta = 'T-404' as const;

type Decisao = 'A' | 'B' | 'dois';

const TEXTO_DA_DECISAO: Readonly<Record<Decisao, string>> = {
  A: 'ficou com A',
  B: 'ficou com B',
  dois: 'lançou os dois',
};

function Lado(props: { readonly letra: string; readonly lado: LadoDoConflito }) {
  return (
    <div className="flex flex-col gap-0.5 border border-border p-3 text-sm">
      <span className="text-xs font-semibold text-muted-foreground">Lado {props.letra}</span>
      <span className="font-semibold">{props.lado.valor}</span>
      <span className="text-[13px] text-muted-foreground">
        {props.lado.quem} · {props.lado.quando}
      </span>
    </div>
  );
}

function CartaoDaRevisao(props: {
  readonly revisao: RevisaoDeSincronizacao;
  readonly decisao: Decisao | undefined;
  readonly aoDecidir: (decisao: Decisao) => void;
}) {
  const { revisao, decisao } = props;
  const { age } = usePermissoes();
  return (
    <Cartao
      titulo={`${revisao.tipo} · ${revisao.titulo}`}
      acao={
        decisao === undefined ? <SeloDeStatus estado="conflict" /> : <SeloDeStatus estado="ok" palavra="Resolvido" />
      }
    >
      <p className="text-sm text-muted-foreground">Estado antes: {revisao.antes}</p>
      <div className="grid gap-3 md:grid-cols-2">
        <Lado letra="A" lado={revisao.ladoA} />
        <Lado letra="B" lado={revisao.ladoB} />
      </div>
      <p className="text-sm">Impacto: {revisao.impacto}</p>
      {decisao !== undefined ? (
        <p className="text-sm font-medium">Resolvido por você: {TEXTO_DA_DECISAO[decisao]}.</p>
      ) : null}
      {decisao === undefined && age ? (
        <div className="flex flex-wrap gap-3">
          <Botao
            variante="secundario"
            aria-label={`Ficar com A em ${revisao.titulo}`}
            onClick={() => {
              props.aoDecidir('A');
            }}
          >
            Ficar com A
          </Botao>
          <Botao
            variante="secundario"
            aria-label={`Ficar com B em ${revisao.titulo}`}
            onClick={() => {
              props.aoDecidir('B');
            }}
          >
            Ficar com B
          </Botao>
          <Botao
            variante="secundario"
            aria-label={`Lançar os dois em ${revisao.titulo}`}
            onClick={() => {
              props.aoDecidir('dois');
            }}
          >
            Lançar os dois
          </Botao>
        </div>
      ) : null}
    </Cartao>
  );
}

function CorpoDasRevisoes({ revisoes }: { readonly revisoes: ReadonlyArray<RevisaoDeSincronizacao> }) {
  const [decisoes, setDecisoes] = useState<Readonly<Record<string, Decisao>>>({});
  const [aviso, setAviso] = useState<string | null>(null);
  if (revisoes.length === 0) return <Vazio titulo="Nada para revisar">Nenhum conflito de sincronização.</Vazio>;
  return (
    <>
      <AvisoDeExemplo mensagem={aviso} />
      {revisoes.map((revisao) => (
        <CartaoDaRevisao
          key={revisao.id}
          revisao={revisao}
          decisao={decisoes[revisao.id]}
          aoDecidir={(decisao) => {
            setDecisoes((atual) => ({ ...atual, [revisao.id]: decisao }));
            setAviso('A decisão não foi aplicada aos dados.');
          }}
        />
      ))}
    </>
  );
}

export function TelaRevisoes() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDaFazenda
      ler={exemplos.fazenda.lerRevisoes}
      area="Acompanhamento"
      titulo="Revisões"
      descricao="Lançamentos que chegaram em conflito e pedem decisão humana."
    >
      {(revisoes) => <CorpoDasRevisoes revisoes={revisoes} />}
    </TelaDaFazenda>
  );
}
