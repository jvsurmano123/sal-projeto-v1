import { textoDasMedidas, type ItemNoRelatorio } from '@central/dominio';
import { SeloDeStatus } from '@central/ui';
import type { ReactNode } from 'react';
import { SELO_DO_ITEM } from '../../textos.ts';

export function LinhaDoQueVimos({ item, children }: { readonly item: ItemNoRelatorio; readonly children?: ReactNode }) {
  const medidas = textoDasMedidas(item);
  const medido = medidas === '' ? '' : `Mediu ${medidas}`;
  const alvo = item.alvo ?? '';
  const comAlvo = [medido, medido === '' ? '' : alvo].filter((texto) => texto !== '').join(' · ');
  return (
    <li className="flex flex-col gap-3 border-t border-border py-3 first:border-t-0">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <div className="min-w-0 grow basis-40 text-sm">
          <p className="font-medium break-words text-foreground">{item.pergunta}</p>
          {comAlvo === '' ? null : <p className="break-words text-muted-foreground tabular-nums">{comAlvo}</p>}
          {item.observacao.trim() === '' ? null : (
            <p className="break-words whitespace-pre-line text-muted-foreground">{item.observacao}</p>
          )}
        </div>
        {item.situacao === null ? null : <SeloDeStatus {...SELO_DO_ITEM[item.situacao]} />}
      </div>
      {children}
    </li>
  );
}
