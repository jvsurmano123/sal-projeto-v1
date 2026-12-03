import { BotaoIcone } from '@central/ui';
import { ArrowDown, ArrowUp } from 'lucide-react';
import type { ArtigoDaTrilha } from '../tiposDosEditores.ts';

function CabecalhoDaTrilha() {
  return (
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
  );
}

export function TabelaDaTrilha(props: {
  readonly artigos: ReadonlyArray<ArtigoDaTrilha>;
  readonly aoMover: (posicao: number, passo: -1 | 1) => void;
}) {
  return (
    <div className="overflow-x-auto border border-border bg-card">
      <table aria-label="Artigos da trilha" className="w-full border-collapse text-sm">
        <CabecalhoDaTrilha />
        <tbody>
          {props.artigos.map((artigo, posicao) => (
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
                      props.aoMover(posicao, -1);
                    }}
                  />
                  <BotaoIcone
                    aria-label={`Descer ${artigo.titulo}`}
                    icone={ArrowDown}
                    onClick={() => {
                      props.aoMover(posicao, 1);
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
  );
}
