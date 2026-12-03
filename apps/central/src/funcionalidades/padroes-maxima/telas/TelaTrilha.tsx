import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { MolduraDaPagina } from '../../casca';
import { ConteudoDaLeitura, useLeitura } from '../../comum';
import { CorpoDoPadrao } from '../componentes/CorpoDoPadrao.tsx';
import { TabelaDaTrilha } from '../componentes/TabelaDaTrilha.tsx';
import type { ArtigoDaTrilha, TrilhaDeExemplo } from '../tiposDosEditores.ts';

export const prancheta = 'T-613' as const;

function mover(artigos: ReadonlyArray<ArtigoDaTrilha>, posicao: number, passo: -1 | 1): ArtigoDaTrilha[] {
  const destino = posicao + passo;
  const atual = artigos[posicao];
  const vizinho = artigos[destino];
  if (atual === undefined || vizinho === undefined) return [...artigos];
  return artigos.map((artigo, indice) => {
    if (indice === posicao) return vizinho;
    return indice === destino ? atual : artigo;
  });
}

function Editor({ exemplo }: { readonly exemplo: TrilhaDeExemplo }) {
  const [artigos, setArtigos] = useState(exemplo.artigos);
  const reordenados = artigos.filter((artigo, indice) => artigo.id !== exemplo.artigos[indice]?.id).length;
  const alterados = artigos.filter(({ situacao }) => situacao === 'alterado').length;
  return (
    <CorpoDoPadrao
      codigo="T-613"
      titulo="Conhecimento e trilha"
      documento={exemplo.documento}
      alteracoes={Math.max(alterados, reordenados > 0 ? alterados + 1 : alterados)}
    >
      {() => (
        <>
          <TabelaDaTrilha
            artigos={artigos}
            aoMover={(posicao, passo) => {
              setArtigos((a) => mover(a, posicao, passo));
            }}
          />
          <p className="text-[13px] leading-5 text-muted-foreground">{exemplo.nota}</p>
        </>
      )}
    </CorpoDoPadrao>
  );
}

export function TelaTrilha() {
  const { exemplos } = useCasosDeUso();
  const leitura = useLeitura(exemplos.padroes.lerTrilha);
  return (
    <MolduraDaPagina>
      <ConteudoDaLeitura leitura={leitura} rotulo="Abrindo a trilha…">
        {(exemplo) => <Editor exemplo={exemplo} />}
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}
