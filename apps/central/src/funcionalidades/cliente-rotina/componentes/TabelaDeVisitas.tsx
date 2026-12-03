import type { VisitaDaTelaDeRotina } from '@central/aplicacao';
import { TabelaDeLeitura } from '../../cliente/index.ts';

function TextoDoRelatorio({ visita }: { readonly visita: VisitaDaTelaDeRotina }) {
  const { situacao, texto } = visita.relatorio;
  if (situacao === 'rascunho') return <span className="font-semibold text-foreground">{texto}</span>;
  return <span className="text-status-info">{texto}</span>;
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
        { id: 'tipo', titulo: 'Tipo', tipo: 'texto', celula: (visita) => visita.tipo },
        { id: 'quem', titulo: 'Quem', tipo: 'texto', celula: (visita) => visita.quem },
        {
          id: 'relatorio',
          titulo: 'Relatório',
          tipo: 'texto',
          celula: (visita) => <TextoDoRelatorio visita={visita} />,
        },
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
