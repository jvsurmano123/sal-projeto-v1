import { Botao } from '@central/ui';
import { MessageCircle } from 'lucide-react';
import { CAMINHO_DE_ENTRAR } from '../../acesso';
import { linkDoAcessoPeloWhatsApp } from '../acessoPeloWhatsApp.ts';

const LINK_SECUNDARIO =
  'inline-flex h-10 items-center gap-2 border border-input bg-card px-4 text-sm font-medium text-foreground hover:border-foreground hover:bg-secondary';

export function CodigoProvisorioDaPessoa(props: {
  readonly codigo: string;
  readonly nomeDeUsuario?: string | undefined;
  readonly aoEntregar: () => void;
}) {
  const whatsapp = linkDoAcessoPeloWhatsApp({
    enderecoDoApp: `${window.location.origin}${CAMINHO_DE_ENTRAR}`,
    nomeDeUsuario: props.nomeDeUsuario,
  });
  return (
    <div role="status" className="flex flex-col gap-2 border-l-3 border-status-ok bg-status-ok-soft p-3 text-sm">
      <p className="font-semibold">
        {props.nomeDeUsuario === undefined ? '' : `Usuário ${props.nomeDeUsuario} · `}código provisório{' '}
        <span className="tabular-nums">{props.codigo}</span>
      </p>
      <p>Entregue o código agora: ele aparece só esta vez. O WhatsApp leva só o link e o usuário, sem o código.</p>
      <div className="flex flex-wrap gap-2">
        <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={LINK_SECUNDARIO}>
          <MessageCircle aria-hidden="true" className="size-4" />
          Enviar pelo WhatsApp
        </a>
        <Botao variante="secundario" onClick={props.aoEntregar}>
          Já entreguei o código
        </Botao>
      </div>
    </div>
  );
}
