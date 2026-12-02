import { useState } from 'react';
import { useParams } from 'react-router';
import { FalhaDaLeitura } from '../../carteira/index.ts';
import {
  EsperaDoPlanejamento,
  PlanejamentoSemLotes,
  PlanejamentoSemPastos,
  PlanejamentoSemPermissao,
} from '../componentes/EstadosDoPlanejamento.tsx';
import { usePlanejamentoDaFazenda, type AcoesDoPlanejamento } from '../dados/usePlanejamentoDaFazenda.ts';
import { EditorDoPlanejamento, type AvisoDaAcao } from './EditorDoPlanejamento.tsx';

export const prancheta = 'T-234' as const;

function AvisoDaUltimaAcao({ aviso }: { readonly aviso: AvisoDaAcao }) {
  return (
    <div role="status" aria-live="polite">
      {aviso === undefined ? null : (
        <p
          className={`border-l-3 px-3 py-2 text-sm leading-5 font-semibold ${aviso.tipo === 'sucesso' ? 'border-status-ok bg-status-ok-soft text-status-ok' : 'border-destructive bg-status-danger-soft text-destructive'}`}
        >
          {aviso.texto}
        </p>
      )}
    </div>
  );
}

function ConteudoDoPlanejamento({
  fazendaId,
  acoes,
}: {
  readonly fazendaId: string;
  readonly acoes: AcoesDoPlanejamento;
}) {
  const [aviso, setAviso] = useState<AvisoDaAcao>(undefined);
  const { leitura } = acoes;
  switch (leitura.tipo) {
    case 'carregando':
      return <EsperaDoPlanejamento />;
    case 'sem_permissao':
      return <PlanejamentoSemPermissao />;
    case 'sem_pastos':
      return <PlanejamentoSemPastos fazendaId={fazendaId} />;
    case 'falhou':
      return (
        <FalhaDaLeitura
          erro={{ codigo: leitura.codigo }}
          oQue="O planejamento forrageiro"
          aoTentarDeNovo={acoes.tentarDeNovo}
        />
      );
    case 'pronta': {
      const { carregado } = leitura;
      if (carregado.planejamento.lotes.length === 0) return <PlanejamentoSemLotes />;
      return (
        <div className="flex flex-col gap-4">
          <AvisoDaUltimaAcao aviso={aviso} />
          <EditorDoPlanejamento key={carregado.geracao} carregado={carregado} acoes={acoes} avisar={setAviso} />
        </div>
      );
    }
  }
}

export function TelaPlanejamentoForrageiro() {
  const { fazendaId = '' } = useParams();
  const acoes = usePlanejamentoDaFazenda(fazendaId);
  return (
    <section aria-labelledby="titulo-do-planejamento" className="flex flex-col gap-4 px-12 pt-6 pb-12">
      <ConteudoDoPlanejamento key={fazendaId} fazendaId={fazendaId} acoes={acoes} />
    </section>
  );
}
