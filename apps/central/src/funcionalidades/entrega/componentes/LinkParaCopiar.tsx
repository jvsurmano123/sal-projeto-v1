import { Botao } from '@central/ui';
import { Copy, Link2 } from 'lucide-react';
import { useId, useState } from 'react';
import type { LinkGerado } from '../portas.ts';
import { diaEMes } from '../textosDoLink.ts';

type Copia = 'parada' | 'copiado' | 'falhou';

async function copiar(texto: string): Promise<Copia> {
  try {
    await navigator.clipboard.writeText(texto);
    return 'copiado';
  } catch {
    return 'falhou';
  }
}

const TEXTO_DA_COPIA: Readonly<Record<Copia, string>> = {
  parada: '',
  copiado: 'Link copiado. Cole na conversa com o cliente.',
  falhou: 'Não deu para copiar. Selecione o link e copie à mão.',
};

export function LinkParaCopiar(props: { readonly titulo: string; readonly link: LinkGerado }) {
  const campo = useId();
  const [copia, setCopia] = useState<Copia>('parada');
  return (
    <section
      aria-label={`Link seguro de ${props.titulo}`}
      className="flex flex-col gap-2 border border-border bg-card p-4"
    >
      <p className="flex items-center gap-1.5 text-sm leading-5 font-semibold text-foreground">
        <Link2 aria-hidden="true" className="size-4 shrink-0 text-primary" />
        {`Link de ${props.titulo} · vence ${diaEMes(props.link.venceEm)}`}
      </p>
      <label htmlFor={campo} className="text-[13px] leading-4 text-muted-foreground">
        O link aparece só agora. Copie e envie ao cliente; para ver de novo, gere outro.
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <input
          id={campo}
          readOnly
          value={props.link.endereco}
          onFocus={(evento) => {
            evento.target.select();
          }}
          className="h-10 min-w-0 grow border border-input bg-card px-3 text-sm text-foreground"
        />
        <Botao
          variante="secundario"
          onClick={() => {
            void copiar(props.link.endereco).then(setCopia);
          }}
        >
          <Copy aria-hidden="true" className="size-4" />
          Copiar link
        </Botao>
      </div>
      <p role="status" className="text-[13px] leading-4 text-foreground empty:hidden">
        {TEXTO_DA_COPIA[copia]}
      </p>
    </section>
  );
}
