import { CircleCheck, GitMerge } from 'lucide-react';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Vazio } from '../../comum';
import { AvisoDeExemplo } from '../componentes/AvisoDeExemplo.tsx';
import { PainelDaRevisao } from '../componentes/PainelDaRevisao.tsx';
import { TelaDaFazenda, usePermissoes } from '../componentes/TelaDaFazenda.tsx';
import type { DecisaoNoServidor, OrigemDaLeitura } from '../portas.ts';
import type { DecisaoDaRevisao, RevisaoDeSincronizacao } from '../tipos.ts';

export const prancheta = 'T-404' as const;

function LinhaDaRevisao(props: {
  readonly revisao: RevisaoDeSincronizacao;
  readonly resolvida: 'sim' | 'nao';
  readonly selecionada: 'sim' | 'nao';
  readonly aoSelecionar: () => void;
}) {
  const { revisao, resolvida } = props;
  const Icone = resolvida === 'sim' ? CircleCheck : GitMerge;
  const complemento = revisao.detalhe === null ? '' : `${revisao.detalhe} · `;
  return (
    <li className="border-t border-border first:border-t-0">
      <button
        type="button"
        aria-pressed={props.selecionada === 'sim'}
        onClick={props.aoSelecionar}
        className={`flex min-h-11 w-full flex-col gap-0.5 px-3.5 py-3 text-left ${props.selecionada === 'sim' ? 'border-l-3 border-status-conflict bg-status-conflict-soft' : 'hover:bg-secondary'}`}
      >
        <span className="text-sm leading-[18px] font-semibold">{revisao.titulo}</span>
        <span
          className={`flex items-center gap-1 text-xs leading-4 ${resolvida === 'sim' ? 'text-status-ok' : 'text-status-conflict'}`}
        >
          <Icone aria-hidden="true" className="size-3.5 shrink-0" />
          {resolvida === 'sim' ? 'Resolvido' : 'Conflito'} · {complemento}
          {revisao.quando}
        </span>
      </button>
    </li>
  );
}

const NO_SERVIDOR: Readonly<Record<DecisaoDaRevisao, DecisaoNoServidor>> = {
  A: 'rejeitado',
  B: 'aprovado',
  dois: 'aprovado',
};

function CorpoDasRevisoes(props: {
  readonly revisoes: ReadonlyArray<RevisaoDeSincronizacao>;
  readonly origem: OrigemDaLeitura;
}) {
  const { revisoes } = props;
  const { exemplos } = useCasosDeUso();
  const { fazenda } = usePermissoes();
  const [decisoes, setDecisoes] = useState<Readonly<Record<string, DecisaoDaRevisao>>>({});
  const [selecionada, setSelecionada] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const confirmar = async (id: string, decisao: DecisaoDaRevisao) => {
    const pedido = { fazendaId: fazenda.fazendaId, eventoId: id, decisao: NO_SERVIDOR[decisao] };
    const feito = await exemplos.fazenda.decidirRevisao(pedido);
    if (!feito.ok) {
      setAviso('A decisão não foi gravada. Confira se você pode decidir e tente de novo.');
      return;
    }
    setDecisoes((anteriores) => ({ ...anteriores, [id]: decisao }));
    setAviso(feito.valor === 'exemplo' ? 'A decisão não foi aplicada aos dados.' : 'Decisão gravada.');
  };
  const atual = revisoes.find((revisao) => revisao.id === selecionada) ?? revisoes[0];
  if (atual === undefined) return <Vazio titulo="Nada para revisar">Nenhum conflito de sincronização.</Vazio>;
  return (
    <>
      <AvisoDeExemplo mensagem={aviso} origem={props.origem} />
      <div className="flex flex-col items-start gap-4 lg:flex-row">
        <ul className="flex w-full shrink-0 flex-col border border-border bg-card lg:w-[300px]">
          {revisoes.map((revisao) => (
            <LinhaDaRevisao
              key={revisao.id}
              revisao={revisao}
              resolvida={decisoes[revisao.id] !== undefined ? 'sim' : 'nao'}
              selecionada={revisao.id === atual.id ? 'sim' : 'nao'}
              aoSelecionar={() => {
                setSelecionada(revisao.id);
              }}
            />
          ))}
        </ul>
        <PainelDaRevisao
          key={atual.id}
          revisao={atual}
          decisao={decisoes[atual.id]}
          aoConfirmar={(decisao) => {
            void confirmar(atual.id, decisao);
          }}
        />
      </div>
    </>
  );
}

export function TelaRevisoes() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDaFazenda
      ler={exemplos.fazenda.lerRevisoes}
      area="Acompanhamento"
      titulo="Revisões de sincronização"
      descricao="Lançamentos feitos sem sinal, em aparelhos diferentes, que mexem na mesma coisa. Só valem depois que alguém decide."
    >
      {(revisoes, origem) => <CorpoDasRevisoes revisoes={revisoes} origem={origem} />}
    </TelaDaFazenda>
  );
}
