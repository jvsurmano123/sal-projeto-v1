import { BotaoDeCampo } from '@central/ui';
import { useState } from 'react';
import { aFalta } from '../compartilhado/aFalta.ts';
import { AvisoDeErro } from '../compartilhado/AvisoDeErro.tsx';
import { useLancar } from '../compartilhado/useLancar.ts';

type Props = { readonly acaoId: string; readonly titulo: string };

export function EscritorDeComentario({ acaoId, titulo }: Props) {
  const { estado, enviar, reiniciar } = useLancar();
  const [texto, setTexto] = useState('');
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={`comentario-${acaoId}`} className="text-base font-semibold">
        Comentário
      </label>
      <textarea
        id={`comentario-${acaoId}`}
        value={texto}
        onChange={(evento) => {
          reiniciar();
          setTexto(evento.target.value);
        }}
        rows={3}
        className="w-full rounded-none border-2 border-input bg-card p-3 text-base focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground"
      />
      <BotaoDeCampo
        aria-label={`Enviar comentário em ${titulo}`}
        {...aFalta(texto.trim() === '' ? 'Escreva o comentário' : undefined)}
        carregando={estado.tipo === 'salvando'}
        {...(estado.tipo === 'salvo' ? { confirmacao: 'Comentário salvo' } : {})}
        onClick={() => {
          void enviar({ tipo: 'acao_comentada', payload: { acaoId, texto: texto.trim() } }).then((id) => {
            if (id !== null) setTexto('');
          });
        }}
      >
        Enviar comentário
      </BotaoDeCampo>
      <AvisoDeErro estado={estado} />
    </div>
  );
}
