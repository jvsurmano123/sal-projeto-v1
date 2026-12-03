import type { ConviteCriado } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { textoDaValidade } from '../../acesso';

export function LinkDoConvite({ convite, nome }: { readonly convite: ConviteCriado; readonly nome: string }) {
  const [copiado, setCopiado] = useState(false);
  const link = `${window.location.origin}/convite/${convite.token}`;
  return (
    <div role="status" className="flex flex-col gap-2 border-l-3 border-status-ok bg-status-ok-soft p-3 text-sm">
      <p className="font-semibold">Convite de {nome} criado. Mande este link para a pessoa:</p>
      <p className="break-all font-medium tabular-nums">{link}</p>
      <p className="text-muted-foreground">
        Vale até {textoDaValidade(convite.expiraEm)} e uma vez só. O link não aparece de novo: copie agora.
      </p>
      <div>
        <Botao
          variante="secundario"
          onClick={() => {
            void navigator.clipboard.writeText(link).then(() => {
              setCopiado(true);
            });
          }}
        >
          {copiado ? 'Link copiado' : 'Copiar o link'}
        </Botao>
      </div>
    </div>
  );
}
