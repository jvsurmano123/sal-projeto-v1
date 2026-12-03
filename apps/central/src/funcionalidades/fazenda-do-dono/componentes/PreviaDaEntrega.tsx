import { Botao } from '@central/ui';
import { Download } from 'lucide-react';
import { SobretituloDeSecao } from './CartaoDeSecao.tsx';
import { usePermissoes } from './TelaDaFazenda.tsx';
import type { EntregaRecebida } from '../tipos.ts';

function NotaRapida(props: { readonly titulo: string; readonly aoNotar: () => void }) {
  return (
    <div className="flex flex-col gap-2 border-t border-border pt-3.5">
      <p className="text-sm leading-[18px] font-medium">Esta entrega ajudou?</p>
      <div role="group" aria-label={`Nota rápida de ${props.titulo}`} className="flex gap-1.5">
        {[1, 2, 3, 4, 5].map((nota) => (
          <button
            key={nota}
            type="button"
            aria-label={`Nota ${String(nota)} de 5 para ${props.titulo}`}
            onClick={props.aoNotar}
            className="size-11 shrink-0 border border-input bg-card text-[15px] hover:bg-secondary"
          >
            {nota}
          </button>
        ))}
      </div>
      <p className="text-xs leading-4 text-muted-foreground">Só a gestão da Máxima vê a sua nota.</p>
    </div>
  );
}

export function PreviaDaEntrega(props: {
  readonly entrega: EntregaRecebida;
  readonly aoAbrir: () => void;
  readonly avisar: (mensagem: string) => void;
}) {
  const { entrega } = props;
  const { age, vePreco } = usePermissoes();
  const numeros = entrega.numeros.filter((numero) => vePreco || numero.dinheiro === 'nao');
  return (
    <aside
      aria-label={`Prévia de ${entrega.titulo}`}
      className="flex w-full shrink-0 flex-col gap-3.5 border border-border bg-card p-5 lg:w-[400px]"
    >
      <SobretituloDeSecao>
        {entrega.tipo} · {entrega.periodo}
      </SobretituloDeSecao>
      <h2 className="font-display text-titulo-2 font-semibold text-foreground">{entrega.resumo}</h2>
      <p className="text-sm leading-[21px]">{entrega.comentario}</p>
      {numeros.length === 0 ? null : (
        <div className="flex flex-col gap-1.5 bg-secondary p-3 text-[13px] leading-4 text-muted-foreground">
          {numeros.map((numero) => (
            <p key={numero.rotulo}>
              {numero.rotulo} <span className="font-semibold text-foreground">{numero.valor}</span> ·{' '}
              {numero.complemento}
            </p>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <Botao className="grow justify-center" aria-label={`Abrir ${entrega.titulo}`} onClick={props.aoAbrir}>
          Abrir entrega
        </Botao>
        <Botao
          variante="secundario"
          onClick={() => {
            props.avisar('O PDF não foi gerado.');
          }}
        >
          <Download aria-hidden="true" className="size-4" />
          PDF
        </Botao>
      </div>
      {age ? (
        <NotaRapida
          titulo={entrega.titulo}
          aoNotar={() => {
            props.avisar('A nota não foi enviada.');
          }}
        />
      ) : null}
    </aside>
  );
}
