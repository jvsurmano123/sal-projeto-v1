import type { ConviteCriado } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { textoDaValidade } from '../../acesso';

export type ConviteEnviado = {
  readonly convite: ConviteCriado;
  readonly nome: string;
  readonly acao: 'criado' | 'reenviado';
};

function textoDoEmail(convite: ConviteCriado): string {
  if (convite.emailEnviado === true) return 'O e-mail com o link já saiu para a pessoa.';
  return 'O e-mail não saiu agora: mande o link pelo WhatsApp.';
}

export function LinkDoConviteDaEquipe({ enviado }: { readonly enviado: ConviteEnviado }) {
  const [copiado, setCopiado] = useState(false);
  const link = `${window.location.origin}/convite/${enviado.convite.token}`;
  return (
    <div role="status" className="flex flex-col gap-2 border-l-3 border-status-ok bg-status-ok-soft p-3 text-sm">
      <p className="font-semibold">
        Convite de {enviado.nome} {enviado.acao === 'criado' ? 'criado' : 'reenviado'}. {textoDoEmail(enviado.convite)}
      </p>
      <p className="break-all font-medium tabular-nums">{link}</p>
      <p className="text-muted-foreground">
        Vale até {textoDaValidade(enviado.convite.expiraEm)} e uma vez só. O link não aparece de novo: copie agora.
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
          {copiado ? 'Link copiado' : 'Copiar link'}
        </Botao>
      </div>
    </div>
  );
}
