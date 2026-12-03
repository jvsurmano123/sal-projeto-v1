import { comentariosDaAcao } from '@central/dominio';
import { MessageSquare } from 'lucide-react';
import { useState } from 'react';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';

export function ComentariosDaAcao({ acaoId }: { readonly acaoId: string }) {
  const { campo } = useFazendaNoCampo();
  const [aberto, setAberto] = useState(false);
  const comentarios = comentariosDaAcao(campo.foto, acaoId);
  if (comentarios.length === 0) return null;
  return (
    <>
      <button
        type="button"
        aria-expanded={aberto}
        onClick={() => {
          setAberto(!aberto);
        }}
        className="flex min-h-12 items-center gap-2 text-left text-base font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground"
      >
        <MessageSquare aria-hidden="true" size={20} />
        {`${String(comentarios.length)} comentário${comentarios.length === 1 ? '' : 's'} · ver`}
      </button>
      {aberto ? (
        <ul aria-label="Comentários" className="flex flex-col gap-1">
          {comentarios.map(({ id, payload }) => (
            <li key={id} className="border-l-3 border-border bg-secondary p-2 text-base">
              {typeof payload['texto'] === 'string' ? payload['texto'] : ''}
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}
