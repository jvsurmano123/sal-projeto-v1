import type { EntregaDaTelaDeDocumentos } from '@central/aplicacao';
import { Botao, SeloDeStatus, type EstadoDoSelo } from '@central/ui';
import { TabelaDeLeitura, type ColunaDeLeitura } from '../../cliente/index.ts';

type Linha = EntregaDaTelaDeDocumentos;

const ESTADO: Record<Linha['situacao'], EstadoDoSelo> = {
  entregue: 'ok',
  mudou: 'warning',
  substituida: 'offline',
};

function acaoDaLinha(linha: Linha) {
  if (linha.situacao === 'mudou') return 'Emitir nova versão';
  if (linha.linkVencido === 'sim') return 'Renovar link';
  return 'Reenviar';
}

export function TabelaDeEntregas(props: { readonly entregas: readonly Linha[]; readonly aoAgir: () => void }) {
  const colunas: ColunaDeLeitura<Linha>[] = [
    {
      id: 'nome',
      titulo: 'Entrega',
      tipo: 'texto',
      celula: (linha) => `${linha.nome} · ${linha.versao}`,
    },
    { id: 'data', titulo: 'Entregue em', tipo: 'texto', celula: (linha) => linha.entregueEm },
    {
      id: 'visto',
      titulo: 'Visualizações',
      tipo: 'texto',
      celula: (linha) => linha.visualizacoes ?? <span className="text-muted-foreground">ainda não vista</span>,
    },
    {
      id: 'link',
      titulo: 'Link',
      tipo: 'texto',
      celula: (linha) =>
        linha.linkVencido === 'sim' ? <SeloDeStatus estado="danger" palavra="Link vencido" /> : linha.linkValeAte,
    },
    {
      id: 'situacao',
      titulo: 'Situação',
      tipo: 'texto',
      celula: (linha) => <SeloDeStatus estado={ESTADO[linha.situacao]} palavra={linha.textoDaSituacao} />,
    },
    {
      id: 'acao',
      titulo: 'Ação',
      tipo: 'texto',
      celula: (linha) =>
        linha.situacao === 'substituida' ? (
          <span className="text-muted-foreground">—</span>
        ) : (
          <Botao variante="texto" aria-label={`${acaoDaLinha(linha)}: ${linha.nome}`} onClick={props.aoAgir}>
            {acaoDaLinha(linha)}
          </Botao>
        ),
    },
  ];
  return (
    <TabelaDeLeitura
      rotulo="Entregas ao cliente"
      colunas={colunas}
      linhas={props.entregas}
      chaveDaLinha={(linha) => linha.id}
      vazio="Nenhuma entrega neste ano. Publique um plano e entregue ao cliente."
    />
  );
}
