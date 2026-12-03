import type { RascunhoDeEntregaDaTelaDeDocumentos } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { TriangleAlert } from 'lucide-react';
import { CartaoDoPainel } from './CartaoDoPainel.tsx';

export function VersoesDaEntrega(props: {
  readonly rascunho: RascunhoDeEntregaDaTelaDeDocumentos;
  readonly aoComparar: () => void;
}) {
  const { versoes } = props.rascunho;
  const antigas = versoes.slice(-2).reverse();
  return (
    <CartaoDoPainel titulo={`${props.rascunho.titulo.replace(/\s+v\d+$/, '')} · versões e visualizações`}>
      <ul aria-label="Versões" className="flex flex-col text-sm leading-6 text-foreground tabular-nums">
        {versoes.map((versao) => (
          <li key={versao.versao} className="flex flex-col">
            <p>
              <span className="font-bold">{versao.versao}</span> · {versao.texto}
            </p>
            {versao.detalhes.map((detalhe) => (
              <p key={detalhe} className="flex items-center gap-1.5 pl-1 text-muted-foreground">
                {detalhe.startsWith('mudou') ? (
                  <TriangleAlert aria-hidden="true" className="size-3.5 shrink-0" />
                ) : null}
                {detalhe}
              </p>
            ))}
          </li>
        ))}
      </ul>
      {antigas.length < 2 ? null : (
        <div>
          <Botao variante="texto" onClick={props.aoComparar}>
            {`Comparar ${antigas[0]?.versao ?? ''} × ${antigas[1]?.versao ?? ''} →`}
          </Botao>
        </div>
      )}
    </CartaoDoPainel>
  );
}
