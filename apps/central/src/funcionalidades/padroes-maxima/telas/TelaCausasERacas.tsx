import { useCallback } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { MolduraDaPagina } from '../../casca';
import { ConteudoDaLeitura, useLeitura } from '../../comum';
import { EditorDasCausas, EditorDasRacas } from '../componentes/EditorDasCausasERacas.tsx';

export const prancheta = 'T-612' as const;

export function TelaCausasERacas() {
  const { padroesDeTabela } = useCasosDeUso();
  const lerCausas = useCallback(() => padroesDeTabela.lerConteudo('causas_morte'), [padroesDeTabela]);
  const lerRacas = useCallback(() => padroesDeTabela.lerConteudo('racas'), [padroesDeTabela]);
  const causas = useLeitura(lerCausas);
  const racas = useLeitura(lerRacas);
  return (
    <MolduraDaPagina>
      <h1 className="font-display text-titulo-1 font-semibold text-foreground">Causas de morte e raças</h1>
      <ConteudoDaLeitura leitura={causas} rotulo="Abrindo as causas de morte…">
        {(publicado) =>
          publicado.tipo === 'causas_morte' ? (
            <EditorDasCausas
              key={`causas-${String(publicado.versao)}`}
              publicado={publicado}
              atualizar={causas.atualizar}
            />
          ) : null
        }
      </ConteudoDaLeitura>
      <ConteudoDaLeitura leitura={racas} rotulo="Abrindo as raças…">
        {(publicado) =>
          publicado.tipo === 'racas' ? (
            <EditorDasRacas
              key={`racas-${String(publicado.versao)}`}
              publicado={publicado}
              atualizar={racas.atualizar}
            />
          ) : null
        }
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}
