import { BotaoIcone } from '@central/ui';
import { ArrowDown, ArrowUp } from 'lucide-react';
import type { ArtigoDaTrilha } from '../tiposDosEditores.ts';

function CabecalhoDaTrilha() {
  return (
    <thead>
      <tr className="bg-secondary text-xs font-semibold text-muted-foreground">
        <th scope="col" className="px-4 py-2.5 text-left">
          Ordem
        </th>
        <th scope="col" className="px-4 py-2.5 text-left">
          Artigo
        </th>
        <th scope="col" className="px-4 py-2.5 text-left">
          Trilha
        </th>
        <th scope="col" className="px-4 py-2.5 text-left">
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
      <table aria-label="Artigos da trilha" className="w-full table-fixed border-collapse text-sm">
        <colgroup>
          <col className="w-[150px]" />
          <col className="w-[44%]" />
          <col className="w-[22%]" />
          <col />
        </colgroup>
        <CabecalhoDaTrilha />
        <tbody>
          {props.artigos.map((artigo, posicao) => (
            <tr key={artigo.id} className="border-t border-border">
              <td className="px-4 py-1">
                <span className="flex items-center gap-1">
                  <span className="w-4 tabular-nums">{posicao + 1}</span>
                  <BotaoIcone
                    aria-label={`Subir ${artigo.titulo}`}
                    icone={ArrowUp}
                    className="size-8"
                    onClick={() => {
                      props.aoMover(posicao, -1);
                    }}
                  />
                  <BotaoIcone
                    aria-label={`Descer ${artigo.titulo}`}
                    icone={ArrowDown}
                    className="size-8"
                    onClick={() => {
                      props.aoMover(posicao, 1);
                    }}
                  />
                </span>
              </td>
              <th
                scope="row"
                className={`px-4 py-3 text-left font-semibold ${artigo.situacao === 'alterado' ? 'bg-status-warning-soft' : ''}`}
              >
                {artigo.situacao === 'alterado' ? '• ' : ''}
                {artigo.titulo}
              </th>
              <td className="px-4 py-3">{artigo.trilha}</td>
              <td className="px-4 py-3">{artigo.publico}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
