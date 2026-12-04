import type { EntregaDaTelaDeDocumentos } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { TriangleAlert } from 'lucide-react';
import { TabelaDeLeitura, type ColunaDeLeitura } from '../../cliente/index.ts';
import { TextoDaSituacao, type TomDoTexto } from './TextoDaSituacao.tsx';

type Linha = EntregaDaTelaDeDocumentos;

const TOM: Record<Exclude<Linha['situacao'], 'mudou'>, TomDoTexto> = { entregue: 'informativo', substituida: 'neutro' };

function Situacao(props: { readonly linha: Linha; readonly aoEmitir: () => void }) {
  const { linha } = props;
  if (linha.situacao !== 'mudou')
    return <TextoDaSituacao tom={TOM[linha.situacao]}>{linha.textoDaSituacao}</TextoDaSituacao>;
  return (
    <Botao
      variante="texto"
      className="text-status-warning"
      aria-label={`${linha.textoDaSituacao}: ${linha.nome}`}
      onClick={props.aoEmitir}
    >
      <TriangleAlert aria-hidden="true" className="size-3.5 shrink-0" />
      {linha.textoDaSituacao}
    </Botao>
  );
}

export function TabelaDeEntregas(props: {
  readonly entregas: readonly Linha[];
  readonly aoEmitir: () => void;
  readonly aoGerarPdf: (linha: Linha) => void;
}) {
  const colunas: ColunaDeLeitura<Linha>[] = [
    { id: 'nome', titulo: 'Entrega', tipo: 'texto', celula: (linha) => linha.nome },
    { id: 'versao', titulo: 'Versão', tipo: 'texto', celula: (linha) => linha.versao },
    { id: 'data', titulo: 'Entregue', tipo: 'texto', celula: (linha) => linha.entregueEm },
    {
      id: 'visto',
      titulo: 'Visualizações',
      tipo: 'texto',
      celula: (linha) => linha.visualizacoes ?? <span className="text-status-warning">não vista</span>,
    },
    {
      id: 'link',
      titulo: 'Link',
      tipo: 'texto',
      celula: (linha) =>
        linha.linkVencido === 'sim' ? <span className="text-muted-foreground">vencido</span> : linha.linkValeAte,
    },
    {
      id: 'pdf',
      titulo: 'PDF',
      tipo: 'texto',
      celula: (linha) =>
        linha.pdf === undefined ? (
          <span className="text-muted-foreground">—</span>
        ) : (
          <Botao
            variante="texto"
            onClick={() => {
              props.aoGerarPdf(linha);
            }}
          >
            Gerar PDF
          </Botao>
        ),
    },
    {
      id: 'situacao',
      titulo: 'Situação',
      tipo: 'texto',
      celula: (linha) => <Situacao linha={linha} aoEmitir={props.aoEmitir} />,
    },
  ];
  return (
    <TabelaDeLeitura
      rotulo="Entregas ao cliente"
      colunas={colunas}
      linhas={props.entregas}
      chaveDaLinha={(linha) => linha.id}
      vazio="Nenhuma entrega neste filtro. Publique um plano e entregue ao cliente."
    />
  );
}
