import type { Resultado } from '@central/dominio';
import type { ReactNode } from 'react';
import { CabecalhoDaPagina, MolduraDaPagina } from '../../casca';
import { ConteudoDaLeitura, SeloDeExemplo, useLeitura, type ErroDaLeitura } from '../../comum';
import type { OrigemDosDados } from '../tipos.ts';

export function TelaDeExemplo<T>(props: {
  readonly ler: () => Promise<Resultado<T, ErroDaLeitura>>;
  readonly sobretitulo: string;
  readonly titulo: string;
  readonly descricao?: string;
  readonly origemDe?: (valor: T) => OrigemDosDados;
  readonly children: (valor: T, atualizar: () => void) => ReactNode;
}) {
  const leitura = useLeitura(props.ler);
  const { origemDe } = props;
  return (
    <MolduraDaPagina>
      <CabecalhoDaPagina sobretitulo={props.sobretitulo} titulo={props.titulo}>
        {props.descricao}
      </CabecalhoDaPagina>
      {origemDe === undefined ? <SeloDeExemplo /> : null}
      <ConteudoDaLeitura leitura={leitura} rotulo={`Abrindo ${props.titulo}…`}>
        {(valor) => (
          <>
            {origemDe !== undefined && origemDe(valor) === 'exemplo' ? <SeloDeExemplo /> : null}
            {props.children(valor, leitura.atualizar)}
          </>
        )}
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}

export function origemDosDados(valor: { readonly origem: OrigemDosDados }): OrigemDosDados {
  return valor.origem;
}
