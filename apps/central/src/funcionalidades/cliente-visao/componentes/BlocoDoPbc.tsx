import type { BlocoDaTelaDeVisao, DestinoDaTelaDeVisao } from '@central/aplicacao';
import { Link } from 'react-router';
import { enderecoDaFazenda } from '../../carteira/index.ts';
import { Cartao } from '../../cliente/index.ts';
import { GraficoDoBloco } from './GraficoDoBloco.tsx';
import { NumeroDoPbc, TEXTO_DO_TOM } from './NumeroDoPbc.tsx';

export type VisaoDoPbc = 'equipe' | 'cliente';

function Ir(props: { readonly fazendaId: string; readonly destino: DestinoDaTelaDeVisao; readonly children: string }) {
  return (
    <Link
      to={enderecoDaFazenda(props.fazendaId, props.destino)}
      className="inline-flex min-h-11 items-center text-[13px] font-medium text-primary hover:underline lg:min-h-0"
    >
      {props.children}
    </Link>
  );
}

export function BlocoDoPbc(props: {
  readonly bloco: BlocoDaTelaDeVisao;
  readonly fazendaId: string;
  readonly visao: VisaoDoPbc;
  readonly aoAbrirDetalhe: () => void;
}) {
  const { bloco } = props;
  const numeros = bloco.numeros.flatMap((numero) => {
    if (props.visao === 'equipe' || numero.emReais === 'nao') return [numero];
    return numero.semReais === null ? [] : [{ ...numero.semReais, semReais: null }];
  });
  return (
    <Cartao
      titulo={bloco.titulo}
      acao={
        <Ir fazendaId={props.fazendaId} destino={bloco.abrirDestino}>
          {bloco.abrirRotulo}
        </Ir>
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {numeros.map((numero) => (
          <NumeroDoPbc key={numero.id} numero={numero} aoAbrir={props.aoAbrirDetalhe} />
        ))}
      </div>
      {bloco.grafico === null ? null : <GraficoDoBloco grafico={bloco.grafico} />}
      {bloco.lista === null ? null : (
        <div className="flex flex-col">
          <p className="pb-1 text-sm font-medium text-foreground">{bloco.lista.titulo}</p>
          {bloco.lista.linhas.map((linha) => (
            <div
              key={linha.rotulo}
              className="flex flex-wrap items-center justify-between gap-x-4 border-t border-border py-2 text-sm"
            >
              <span className="text-foreground">{linha.rotulo}</span>
              {linha.destino === null ? (
                <span
                  className={
                    TEXTO_DO_TOM[linha.tom] === 'text-muted-foreground'
                      ? 'text-foreground'
                      : `${TEXTO_DO_TOM[linha.tom]} font-medium`
                  }
                >
                  {linha.valor}
                </span>
              ) : (
                <Ir fazendaId={props.fazendaId} destino={linha.destino}>
                  {linha.valor}
                </Ir>
              )}
            </div>
          ))}
        </div>
      )}
    </Cartao>
  );
}
