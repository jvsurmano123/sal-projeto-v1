import { Botao } from '@central/ui';
import { Download } from 'lucide-react';
import { LinkDaEntregaRecebida, NotaDaEntregaRecebida } from './AcoesDaEntregaRecebida.tsx';
import { SobretituloDeSecao } from './CartaoDeSecao.tsx';
import { usePermissoes } from './TelaDaFazenda.tsx';
import type { EntregaRecebida } from '../tipos.ts';

export function PreviaDaEntrega(props: {
  readonly entrega: EntregaRecebida;
  readonly aoAbrir: () => void;
  readonly aoBaixar: () => void;
}) {
  const { entrega } = props;
  const { avalia, vePreco } = usePermissoes();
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
        <Botao variante="secundario" onClick={props.aoBaixar}>
          <Download aria-hidden="true" className="size-4" />
          PDF
        </Botao>
      </div>
      {avalia ? <LinkDaEntregaRecebida key={`link-${entrega.id}`} entrega={entrega} /> : null}
      {avalia ? <NotaDaEntregaRecebida key={`nota-${entrega.id}`} entrega={entrega} /> : null}
    </aside>
  );
}
