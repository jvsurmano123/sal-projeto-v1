import type { DocumentoDoCofreDaTelaDeDocumentos } from '@central/aplicacao';
import { SeloDeStatus, type EstadoDoSelo } from '@central/ui';
import { TabelaDeLeitura } from '../../cliente/index.ts';

type Linha = DocumentoDoCofreDaTelaDeDocumentos;

const ESTADO: Record<Linha['situacao'], EstadoDoSelo> = {
  vence: 'warning',
  'em-dia': 'ok',
  usada: 'offline',
};

export function TabelaDoCofre(props: {
  readonly documentos: readonly Linha[];
  readonly rotuloDaCategoria: (id: string) => string;
}) {
  return (
    <TabelaDeLeitura
      rotulo="Documentos do cofre"
      colunas={[
        { id: 'nome', titulo: 'Documento', tipo: 'texto', celula: (linha) => linha.nome },
        {
          id: 'categoria',
          titulo: 'Categoria',
          tipo: 'texto',
          celula: (linha) => props.rotuloDaCategoria(linha.categoria),
        },
        { id: 'validade', titulo: 'Validade', tipo: 'texto', celula: (linha) => linha.validade },
        {
          id: 'ligado',
          titulo: 'Ligado a',
          tipo: 'texto',
          celula: (linha) => linha.ligadoA ?? <span className="text-muted-foreground">—</span>,
        },
        {
          id: 'situacao',
          titulo: 'Situação',
          tipo: 'texto',
          celula: (linha) => <SeloDeStatus estado={ESTADO[linha.situacao]} palavra={linha.textoDaSituacao} />,
        },
      ]}
      linhas={props.documentos}
      chaveDaLinha={(linha) => linha.id}
      vazio="Nenhum documento nesta categoria. Envie o primeiro documento ao cofre."
    />
  );
}
