import type { ConteudoDoPadraoDocumental } from '@central/dominio';
import { useState } from 'react';
import { gravacaoNaBarra } from '../dados/gravacaoNaBarra.ts';
import { motivoParaNaoPublicar, type PadraoNaTela } from '../dados/padraoNaTela.ts';
import type { GravacaoDoPadrao } from '../dados/usePadraoDocumental.ts';
import { CorpoDoPadrao } from './CorpoDoPadrao.tsx';
import { TabelaDoPadrao } from './TabelaDoPadrao.tsx';
import { linhasDaTabela, TabelaEditavelDoPadrao, type ColunaEditavel } from './TabelaEditavelDoPadrao.tsx';

export type FormaDaTabela<C, I> = {
  readonly codigo: string;
  readonly titulo: string;
  readonly nota: string;
  readonly larguras: ReadonlyArray<string>;
  readonly colunasDiscretas: ReadonlyArray<number>;
  readonly estiloDoSelo: 'selo' | 'texto';
  readonly colunas: ReadonlyArray<ColunaEditavel<I>>;
  readonly itensDe: (conteudo: C) => ReadonlyArray<I>;
  readonly comItens: (conteudo: C, itens: ReadonlyArray<I>) => C;
};

function contarAlteracoes<I extends { readonly id: string }>(
  itens: ReadonlyArray<I>,
  publicados: ReadonlyArray<I>,
): number {
  const removidos = publicados.filter(({ id }) => !itens.some((item) => item.id === id)).length;
  const mudados = itens.filter((item) => {
    const publicado = publicados.find(({ id }) => id === item.id);
    return publicado === undefined || JSON.stringify(publicado) !== JSON.stringify(item);
  }).length;
  return removidos + mudados;
}

export function EditorDaTabelaDocumental<
  C extends ConteudoDoPadraoDocumental,
  I extends { readonly id: string },
>(props: {
  readonly forma: FormaDaTabela<C, I>;
  readonly tela: PadraoNaTela<C>;
  readonly gravacao: GravacaoDoPadrao<C>;
}) {
  const { forma, tela } = props;
  const [conteudo, setConteudo] = useState(tela.inicial);
  const itens = forma.itensDe(conteudo);
  const publicados = tela.publicado === null ? [] : forma.itensDe(tela.publicado);
  const motivo = motivoParaNaoPublicar(conteudo);
  return (
    <CorpoDoPadrao
      codigo={forma.codigo}
      titulo={forma.titulo}
      documento={tela.documento}
      alteracoes={contarAlteracoes(itens, publicados)}
      gravacao={gravacaoNaBarra(props.gravacao, conteudo)}
      {...(motivo === undefined ? {} : { motivoParaNaoPublicar: motivo })}
    >
      {(modo) => (
        <>
          {modo === 'rascunho' ? (
            <TabelaEditavelDoPadrao
              rotulo={forma.titulo}
              colunas={forma.colunas}
              itens={itens}
              publicados={publicados}
              larguras={forma.larguras}
              aoMudar={(mudado) => {
                setConteudo((atual) =>
                  forma.comItens(
                    atual,
                    forma.itensDe(atual).map((item) => (item.id === mudado.id ? mudado : item)),
                  ),
                );
              }}
            />
          ) : (
            <TabelaDoPadrao
              rotulo={forma.titulo}
              colunas={forma.colunas}
              linhas={linhasDaTabela(forma.colunas, itens, publicados)}
              larguras={forma.larguras}
              colunasDiscretas={forma.colunasDiscretas}
              estiloDoSelo={forma.estiloDoSelo}
            />
          )}
          <p className="text-[13px] leading-5 text-muted-foreground">{forma.nota}</p>
        </>
      )}
    </CorpoDoPadrao>
  );
}
