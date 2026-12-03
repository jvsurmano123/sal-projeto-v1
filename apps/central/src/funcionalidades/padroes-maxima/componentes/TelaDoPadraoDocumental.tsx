import type { ConteudoDoTipo, TipoDePadraoDocumental } from '@central/dominio';
import { Fragment, type ReactNode } from 'react';
import { MolduraDaPagina } from '../../casca';
import { ConteudoDaLeitura } from '../../comum';
import { chaveDoPadrao, padraoNaTela, type PadraoNaTela } from '../dados/padraoNaTela.ts';
import { usePadraoDocumental, type GravacaoDoPadrao } from '../dados/usePadraoDocumental.ts';

export type EditorDoPadrao<T extends TipoDePadraoDocumental> = {
  readonly tela: PadraoNaTela<ConteudoDoTipo<T>>;
  readonly gravacao: GravacaoDoPadrao<ConteudoDoTipo<T>>;
};

export function TelaDoPadraoDocumental<T extends TipoDePadraoDocumental>(props: {
  readonly tipo: T;
  readonly rotulo: string;
  readonly children: (editor: EditorDoPadrao<T>) => ReactNode;
}) {
  const { leitura, gravacao } = usePadraoDocumental(props.tipo);
  return (
    <MolduraDaPagina>
      <ConteudoDaLeitura leitura={leitura} rotulo={props.rotulo}>
        {(documento) => (
          <Fragment key={chaveDoPadrao(documento)}>
            {props.children({ tela: padraoNaTela(props.tipo, documento), gravacao })}
          </Fragment>
        )}
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}
