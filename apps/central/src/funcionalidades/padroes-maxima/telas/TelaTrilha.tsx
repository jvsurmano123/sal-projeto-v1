import { BotaoIcone } from '@central/ui';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { MolduraDaPagina } from '../../casca';
import { ConteudoDaLeitura, useLeitura } from '../../comum';
import { CorpoDoPadrao } from '../componentes/CorpoDoPadrao.tsx';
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
          <div className="overflow-x-auto border border-border bg-card">
            <table aria-label="Artigos da trilha" className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-secondary text-xs font-semibold text-muted-foreground">
                  <th scope="col" className="px-3 py-2 text-left">
                    Ordem
                  </th>
                  <th scope="col" className="px-3 py-2 text-left">
                    Artigo
                  </th>
                  <th scope="col" className="px-3 py-2 text-left">
                    Trilha
                  </th>
                  <th scope="col" className="px-3 py-2 text-left">
                    Público
                  </th>
                </tr>
              </thead>
              <tbody>
                {artigos.map((artigo, posicao) => (
                  <tr
                    key={artigo.id}
                    className={`border-t border-border ${artigo.situacao === 'alterado' ? 'bg-status-warning-soft' : ''}`}
                  >
                    <td className="px-3 py-1.5">
                      <span className="flex items-center gap-1">
                        <span className="w-4 tabular-nums">{posicao + 1}</span>
                        <BotaoIcone
                          aria-label={`Subir ${artigo.titulo}`}
                          icone={ArrowUp}
                          onClick={() => {
                            setArtigos((a) => mover(a, posicao, -1));
                          }}
                        />
                        <BotaoIcone
                          aria-label={`Descer ${artigo.titulo}`}
                          icone={ArrowDown}
                          onClick={() => {
                            setArtigos((a) => mover(a, posicao, 1));
                          }}
                        />
                      </span>
                    </td>
                    <th scope="row" className="px-3 py-2 text-left font-semibold">
                      {artigo.situacao === 'alterado' ? '• ' : ''}
                      {artigo.titulo}
                    </th>
                    <td className="px-3 py-2">{artigo.trilha}</td>
                    <td className="px-3 py-2">{artigo.publico}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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
