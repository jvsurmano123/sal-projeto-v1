import type { VisitaDaTelaDeRotina } from '@central/aplicacao';
import { SeloDeStatus, type EstadoDoSelo } from '@central/ui';
import { CAMINHOS_DA_MAXIMA } from '../../casca';
import { TabelaDeLeitura } from '../../cliente/index.ts';
import { LinkDeTexto } from './LinkDeTexto.tsx';
import { VISITA_COM_FALHA } from './visitaDoHistorico.ts';

const ESTADO_DO_RELATORIO: Readonly<Record<VisitaDaTelaDeRotina['relatorio']['situacao'], EstadoDoSelo>> = {
  agendada: 'info',
  rascunho: 'warning',
  entregue: 'ok',
};

function enderecoDaVisita(visita: VisitaDaTelaDeRotina): string {
  return `${CAMINHOS_DA_MAXIMA.visitas}/${visita.id}`;
}

function NomeDaVisita({ visita }: { readonly visita: VisitaDaTelaDeRotina }) {
  if (visita.falha !== undefined) return visita.tipo;
  return (
    <LinkDeTexto para={enderecoDaVisita(visita)}>
      {visita.tipo} <span className="sr-only">{`de ${visita.data}: abrir a visita`}</span>
    </LinkDeTexto>
  );
}

function RelatorioDaVisita({ visita }: { readonly visita: VisitaDaTelaDeRotina }) {
  if (visita.falha !== undefined) {
    return (
      <div className="min-w-60">
        <SeloDeStatus estado="danger" palavra={VISITA_COM_FALHA} />
      </div>
    );
  }
  const { situacao, texto } = visita.relatorio;
  return (
    <div className="flex flex-wrap items-center gap-x-3">
      <SeloDeStatus estado={ESTADO_DO_RELATORIO[situacao]} palavra={texto} />
      {situacao === 'agendada' ? null : (
        <LinkDeTexto para={`${enderecoDaVisita(visita)}/relatorio`}>
          Abrir relatório <span className="sr-only">{`de ${visita.data}`}</span>
        </LinkDeTexto>
      )}
    </div>
  );
}

export function TabelaDeVisitas(props: { readonly visitas: readonly VisitaDaTelaDeRotina[] }) {
  return (
    <TabelaDeLeitura
      rotulo="Visitas"
      chaveDaLinha={(visita) => visita.id}
      vazio="Nenhuma visita registrada."
      linhas={props.visitas}
      colunas={[
        { id: 'data', titulo: 'Data', tipo: 'texto', celula: (visita) => visita.data },
        { id: 'tipo', titulo: 'Tipo', tipo: 'texto', celula: (visita) => <NomeDaVisita visita={visita} /> },
        {
          id: 'relatorio',
          titulo: 'Relatório',
          tipo: 'texto',
          celula: (visita) => <RelatorioDaVisita visita={visita} />,
        },
        { id: 'quem', titulo: 'Quem', tipo: 'texto', celula: (visita) => visita.quem },
        {
          id: 'resultado',
          titulo: 'Resultado',
          tipo: 'texto',
          celula: (visita) => <span className="text-muted-foreground">{visita.resultado ?? '—'}</span>,
        },
      ]}
    />
  );
}
