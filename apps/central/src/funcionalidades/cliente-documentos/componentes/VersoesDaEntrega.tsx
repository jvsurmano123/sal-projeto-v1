import type { RascunhoDeEntregaDaTelaDeDocumentos } from '@central/aplicacao';
import { Cartao } from '../../cliente/index.ts';

export function VersoesDaEntrega({ rascunho }: { readonly rascunho: RascunhoDeEntregaDaTelaDeDocumentos }) {
  return (
    <Cartao titulo={`Versões e visualizações · ${rascunho.titulo}`}>
      <ul aria-label="Versões" className="flex flex-col">
        {rascunho.versoes.map((versao) => (
          <li
            key={versao.versao}
            className="flex flex-col gap-1 border-t border-border py-3 first:border-t-0 first:pt-0"
          >
            <p className="text-sm leading-5 text-foreground">
              <span className="font-semibold">{versao.versao}</span> · {versao.texto}
            </p>
            {versao.detalhes.map((detalhe) => (
              <p key={detalhe} className="text-[13px] leading-[18px] text-muted-foreground">
                {detalhe}
              </p>
            ))}
          </li>
        ))}
      </ul>
    </Cartao>
  );
}
