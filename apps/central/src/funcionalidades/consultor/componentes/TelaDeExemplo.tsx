import type { Resultado } from '@central/dominio';
import type { ReactNode } from 'react';
import { CabecalhoDaPagina, MolduraDaPagina } from '../../casca';
import { ConteudoDaLeitura, SeloDeExemplo, useLeitura, type ErroDaLeitura } from '../../comum';

export function TelaDeExemplo<T>(props: {
  readonly ler: () => Promise<Resultado<T, ErroDaLeitura>>;
  readonly sobretitulo: string;
  readonly titulo: string;
  readonly descricao?: string;
  readonly children: (valor: T) => ReactNode;
}) {
  const leitura = useLeitura(props.ler);
  return (
    <MolduraDaPagina>
      <CabecalhoDaPagina sobretitulo={props.sobretitulo} titulo={props.titulo}>
        {props.descricao}
      </CabecalhoDaPagina>
      <SeloDeExemplo />
      <ConteudoDaLeitura leitura={leitura} rotulo={`Abrindo ${props.titulo}…`}>
        {props.children}
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}
