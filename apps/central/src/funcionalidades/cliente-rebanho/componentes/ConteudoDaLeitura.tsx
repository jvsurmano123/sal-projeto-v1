import type { OrigemDosDados } from '@central/aplicacao';
import type { ReactNode } from 'react';
import { FalhaDaLeitura } from '../../carteira/index.ts';
import { AvisoDeDadosDeExemplo, MolduraDaAba, type LeituraDaTela } from '../../cliente/index.ts';

export function ConteudoDaLeitura<T>(props: {
  readonly leitura: LeituraDaTela<T>;
  readonly oQue: string;
  readonly children: (conjunto: T, aviso: ReactNode) => ReactNode;
}) {
  const { estado } = props.leitura;
  if (estado.tipo === 'carregando') {
    return (
      <MolduraDaAba>
        <p role="status" aria-busy="true" className="text-sm text-muted-foreground">
          Carregando…
        </p>
      </MolduraDaAba>
    );
  }
  if (estado.tipo === 'falhou') {
    return (
      <MolduraDaAba>
        <FalhaDaLeitura erro={estado.erro} oQue={props.oQue} aoTentarDeNovo={props.leitura.tentarDeNovo} />
      </MolduraDaAba>
    );
  }
  const origem: OrigemDosDados = estado.origem;
  return <>{props.children(estado.conteudo, origem === 'exemplo' ? <AvisoDeDadosDeExemplo /> : null)}</>;
}
