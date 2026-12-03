import type { DocumentoDoCofreDaTelaDeDocumentos } from '@central/aplicacao';
import { TabelaDeLeitura } from '../../cliente/index.ts';
import { TextoDaSituacao, type TomDoTexto } from './TextoDaSituacao.tsx';

type Linha = DocumentoDoCofreDaTelaDeDocumentos;

const TOM: Record<Linha['situacao'], TomDoTexto> = { vence: 'warning', 'em-dia': 'ok', usada: 'ok' };

export function TabelaDoCofre(props: { readonly documentos: readonly Linha[] }) {
  return (
    <TabelaDeLeitura
      rotulo="Documentos do cofre"
      colunas={[
        { id: 'nome', titulo: 'Documento', tipo: 'texto', celula: (linha) => linha.nome },
        { id: 'validade', titulo: 'Validade', tipo: 'texto', celula: (linha) => linha.validade },
        {
          id: 'ligado',
          titulo: 'Ligado a',
          tipo: 'texto',
          celula: (linha) =>
            linha.ligadoA === null ? (
              <span className="text-primary">—</span>
            ) : (
              <span className="text-primary">{linha.ligadoA}</span>
            ),
        },
        {
          id: 'situacao',
          titulo: 'Situação',
          tipo: 'texto',
          celula: (linha) => <TextoDaSituacao tom={TOM[linha.situacao]}>{linha.textoDaSituacao}</TextoDaSituacao>,
        },
      ]}
      linhas={props.documentos}
      chaveDaLinha={(linha) => linha.id}
      vazio="Nenhum documento nesta categoria. Envie o primeiro documento ao cofre."
    />
  );
}
