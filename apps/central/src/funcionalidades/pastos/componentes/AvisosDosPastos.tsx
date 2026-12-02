import type { PastosDaFazenda } from '@central/aplicacao';
import { TriangleAlert } from 'lucide-react';
import { numero, plural } from './formatos.ts';

export function AvisosDosPastos({ pastos }: { readonly pastos: PastosDaFazenda }) {
  const { lotesEmPastoDesconhecido, pastosSemParametros } = pastos;
  if (lotesEmPastoDesconhecido.length === 0 && pastosSemParametros === 0) return null;
  return (
    <div
      role="note"
      className="flex items-start gap-2 border-l-3 border-status-warning bg-status-warning-soft px-3 py-2.5 text-[13px] leading-[18px] text-foreground"
    >
      <TriangleAlert aria-hidden="true" className="mt-px size-4 shrink-0 text-status-warning" />
      <ul className="flex flex-col gap-1">
        {pastosSemParametros > 0 ? (
          <li>
            <span className="font-semibold">{plural(pastosSemParametros, 'pasto a revisar', 'pastos a revisar')}</span>:
            sem forrageira ou área efetiva, fica fora da conta de suporte até o cadastro ser completado.
          </li>
        ) : null}
        {lotesEmPastoDesconhecido.map((lote) => (
          <li key={lote.loteId}>
            <span className="font-semibold">
              Lote {lote.nome} · {numero(lote.cabecas)} cab
            </span>{' '}
            está num pasto que não está no cadastro ({lote.pastoId}). Confira o pasto do lote.
          </li>
        ))}
      </ul>
    </div>
  );
}
