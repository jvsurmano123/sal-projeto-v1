import type { ArtigoDoPadrao, ConteudoDaTrilha } from '@central/dominio';
import { useState } from 'react';
import { CorpoDoPadrao } from '../componentes/CorpoDoPadrao.tsx';
import { TabelaDaTrilha } from '../componentes/TabelaDaTrilha.tsx';
import { TelaDoPadraoDocumental, type EditorDoPadrao } from '../componentes/TelaDoPadraoDocumental.tsx';
import { gravacaoNaBarra } from '../dados/gravacaoNaBarra.ts';
import { motivoParaNaoPublicar } from '../dados/padraoNaTela.ts';
import type { ArtigoDaTrilha } from '../tiposDosEditores.ts';

export const prancheta = 'T-613' as const;

const NOTA =
  'Artigos com público "Fazenda" aparecem na Central de ajuda (T-410); os de consultor, na trilha de formação.';

function mover(artigos: ReadonlyArray<ArtigoDoPadrao>, posicao: number, passo: -1 | 1): ArtigoDoPadrao[] {
  const destino = posicao + passo;
  const atual = artigos[posicao];
  const vizinho = artigos[destino];
  if (atual === undefined || vizinho === undefined) return [...artigos];
  return artigos.map((artigo, indice) => {
    if (indice === posicao) return vizinho;
    return indice === destino ? atual : artigo;
  });
}

function artigosNaTela(conteudo: ConteudoDaTrilha, publicado: ConteudoDaTrilha | null): ReadonlyArray<ArtigoDaTrilha> {
  return conteudo.artigos.map((artigo) => {
    const original = publicado?.artigos.find(({ id }) => id === artigo.id);
    const igual = publicado === null || (original !== undefined && JSON.stringify(original) === JSON.stringify(artigo));
    return { ...artigo, situacao: igual ? 'normal' : 'alterado' };
  });
}

function Editor({ tela, gravacao }: EditorDoPadrao<'trilha'>) {
  const [conteudo, setConteudo] = useState(tela.inicial);
  const artigos = artigosNaTela(conteudo, tela.publicado);
  const publicados = tela.publicado?.artigos ?? [];
  const reordenados = conteudo.artigos.some((artigo, indice) => artigo.id !== (publicados[indice]?.id ?? artigo.id));
  const alterados = artigos.filter(({ situacao }) => situacao === 'alterado').length;
  const motivo = motivoParaNaoPublicar(conteudo);
  return (
    <CorpoDoPadrao
      codigo="T-613"
      titulo="Conhecimento e trilha"
      documento={tela.documento}
      alteracoes={alterados + (reordenados ? 1 : 0)}
      gravacao={gravacaoNaBarra(gravacao, conteudo)}
      {...(motivo === undefined ? {} : { motivoParaNaoPublicar: motivo })}
    >
      {() => (
        <>
          <TabelaDaTrilha
            artigos={artigos}
            aoMover={(posicao, passo) => {
              setConteudo((atual) => ({ ...atual, artigos: mover(atual.artigos, posicao, passo) }));
            }}
          />
          <p className="text-[13px] leading-5 text-muted-foreground">{NOTA}</p>
        </>
      )}
    </CorpoDoPadrao>
  );
}

export function TelaTrilha() {
  return (
    <TelaDoPadraoDocumental tipo="trilha" rotulo="Abrindo a trilha…">
      {(editor) => <Editor {...editor} />}
    </TelaDoPadraoDocumental>
  );
}
