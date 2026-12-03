import { MolduraDaPagina } from '../../casca';
import { ConteudoDaLeitura } from '../../comum';
import type { SituacaoDaLeitura } from '../../comum';
import type { TabelaDoPadraoDeExemplo } from '../tipos.ts';
import { CorpoDoPadrao } from './CorpoDoPadrao.tsx';
import { TabelaDoPadrao } from './TabelaDoPadrao.tsx';

export type LeituraDaTabela = {
  readonly situacao: SituacaoDaLeitura<TabelaDoPadraoDeExemplo>;
  readonly atualizar: () => void;
};

export function TelaDeTabelaDoPadrao(props: {
  readonly leitura: LeituraDaTabela;
  readonly codigo: string;
  readonly titulo: string;
  readonly larguras: ReadonlyArray<string>;
  readonly colunasDiscretas: ReadonlyArray<number>;
  readonly estiloDoSelo: 'selo' | 'texto';
}) {
  return (
    <MolduraDaPagina>
      <ConteudoDaLeitura leitura={props.leitura} rotulo={`Abrindo ${props.titulo}…`}>
        {(exemplo) => (
          <CorpoDoPadrao
            codigo={props.codigo}
            titulo={props.titulo}
            documento={exemplo.documento}
            alteracoes={
              exemplo.linhas.filter((linha) => linha.celulas.some(({ situacao }) => situacao === 'alterada')).length
            }
          >
            {() => (
              <>
                <TabelaDoPadrao
                  rotulo={props.titulo}
                  colunas={exemplo.colunas}
                  linhas={exemplo.linhas}
                  larguras={props.larguras}
                  colunasDiscretas={props.colunasDiscretas}
                  estiloDoSelo={props.estiloDoSelo}
                />
                <p className="text-[13px] leading-5 text-muted-foreground">{exemplo.nota}</p>
              </>
            )}
          </CorpoDoPadrao>
        )}
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}
