import { podeAbrirAreaDaFazenda } from '@central/dominio';
import type { Resultado } from '@central/dominio';
import type { ReactNode } from 'react';
import { CabecalhoDaPagina, MolduraDaPagina, useFazendaDaSessao } from '../../casca';
import { ConteudoDaLeitura, SeloDeExemplo, useLeitura, type ErroDaLeitura } from '../../comum';

export function usePermissoes() {
  const fazenda = useFazendaDaSessao();
  return {
    fazenda,
    vePreco: podeAbrirAreaDaFazenda(fazenda.papel, 'valores'),
    age: fazenda.papel !== 'leitura',
    aprova: podeAbrirAreaDaFazenda(fazenda.papel, 'aprovacoes'),
    ehDono: fazenda.papel === 'admin' || fazenda.papel === 'dono_cliente',
  };
}

export function TelaDaFazenda<T>(props: {
  readonly ler: () => Promise<Resultado<T, ErroDaLeitura>>;
  readonly area: string;
  readonly titulo: string;
  readonly descricao?: string;
  readonly children: (valor: T) => ReactNode;
}) {
  const { fazenda } = usePermissoes();
  const leitura = useLeitura(props.ler);
  return (
    <MolduraDaPagina>
      <CabecalhoDaPagina sobretitulo={`${fazenda.nome} · ${props.area}`} titulo={props.titulo}>
        {props.descricao}
      </CabecalhoDaPagina>
      <SeloDeExemplo />
      <ConteudoDaLeitura leitura={leitura} rotulo={`Abrindo ${props.titulo}…`}>
        {props.children}
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}
