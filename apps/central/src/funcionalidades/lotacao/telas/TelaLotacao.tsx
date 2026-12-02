import { useState } from 'react';
import { useParams } from 'react-router';
import { FalhaDaLeitura } from '../../carteira/index.ts';
import { EsperaDaLotacao, LotacaoSemPastos, LotacaoSemPermissao } from '../componentes/EstadosDaLotacao.tsx';
import { useLotacaoDaFazenda, type AcoesDaLotacao } from '../dados/useLotacaoDaFazenda.ts';
import { EditorDaLotacao, type AvisoDaAcao } from './EditorDaLotacao.tsx';

export const prancheta = 'T-232' as const;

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

function ConteudoDaLotacao({ fazendaId, acoes }: { readonly fazendaId: string; readonly acoes: AcoesDaLotacao }) {
  const [aviso, setAviso] = useState<AvisoDaAcao>(undefined);
  const { leitura } = acoes;
  switch (leitura.tipo) {
    case 'carregando':
      return <EsperaDaLotacao />;
    case 'sem_permissao':
      return <LotacaoSemPermissao />;
    case 'falhou':
      return <FalhaDaLeitura erro={{ codigo: leitura.codigo }} oQue="A lotação" aoTentarDeNovo={acoes.tentarDeNovo} />;
    case 'pronta': {
      const { lotacao } = leitura;
      if (lotacao.epocas.aguas.pastos.length === 0) return <LotacaoSemPastos fazendaId={fazendaId} />;
      return (
        <div className="flex flex-col gap-4">
          <AvisoDaUltimaAcao aviso={aviso} />
          <EditorDaLotacao
            key={String(lotacao.documento?.versoes.length ?? 0)}
            carregada={lotacao}
            acoes={acoes}
            avisar={setAviso}
          />
        </div>
      );
    }
  }
}

export function TelaLotacao() {
  const { fazendaId = '' } = useParams();
  const acoes = useLotacaoDaFazenda(fazendaId);
  return (
    <section aria-labelledby="titulo-da-lotacao" className="flex flex-col gap-4 px-4 pt-6 pb-12 md:px-12">
      <ConteudoDaLotacao key={fazendaId} fazendaId={fazendaId} acoes={acoes} />
    </section>
  );
}
