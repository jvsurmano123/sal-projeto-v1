import { useCallback } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { MolduraDaPagina } from '../../casca';
import { ConteudoDaLeitura, useLeitura } from '../../comum';
import { EditorDasCategorias } from '../componentes/EditorDasCategorias.tsx';

export const prancheta = 'T-601' as const;

export function TelaCategorias() {
  const { padroesDeTabela } = useCasosDeUso();
  const ler = useCallback(() => padroesDeTabela.lerConteudo('categorias'), [padroesDeTabela]);
  const leitura = useLeitura(ler);
  return (
    <MolduraDaPagina>
      <h1 className="font-display text-titulo-1 font-semibold text-foreground">Categorias animais</h1>
      <ConteudoDaLeitura leitura={leitura} rotulo="Abrindo as categorias…">
        {(publicado) =>
          publicado.tipo === 'categorias' ? (
            <EditorDasCategorias key={publicado.versao} publicado={publicado} atualizar={leitura.atualizar} />
          ) : null
        }
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}
