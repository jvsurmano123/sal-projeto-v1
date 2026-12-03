import type { DadosDoCofreDaTelaDeDocumentos } from '@central/aplicacao';
import { SeloDeStatus } from '@central/ui';
import { useState } from 'react';
import { FiltroPorChips } from '../../cliente/index.ts';
import { DialogoDoDocumento } from './DialogoDoDocumento.tsx';
import { TabelaDoCofre } from './TabelaDoCofre.tsx';

export function CorpoDoCofre(props: {
  readonly conteudo: DadosDoCofreDaTelaDeDocumentos;
  readonly enviando: 'sim' | 'nao';
  readonly aoFechar: () => void;
  readonly aoGuardar: () => void;
}) {
  const { conteudo } = props;
  const [categoria, setCategoria] = useState('todos');
  const vencendo = conteudo.documentos.filter((documento) => documento.situacao === 'vence').length;
  const visiveis =
    categoria === 'todos' ? conteudo.documentos : conteudo.documentos.filter((item) => item.categoria === categoria);
  const total = conteudo.categorias.reduce((soma, item) => soma + item.quantidade, 0);
  return (
    <>
      {vencendo > 0 ? (
        <p role="alert" className="flex flex-wrap items-center gap-2 text-sm leading-5 text-foreground">
          <SeloDeStatus estado="warning" palavra="Atenção" />
          {String(vencendo)} documentos vencem nos próximos {String(conteudo.janelaDeVencimentoEmDias)} dias.
        </p>
      ) : null}
      <FiltroPorChips
        rotulo="Categoria do documento"
        valor={categoria}
        aoMudar={setCategoria}
        opcoes={[
          { valor: 'todos', rotulo: `Todos · ${String(total)}` },
          ...conteudo.categorias.map((item) => ({
            valor: item.id,
            rotulo: `${item.rotulo} · ${String(item.quantidade)}`,
          })),
        ]}
      />
      <TabelaDoCofre
        documentos={visiveis}
        rotuloDaCategoria={(id) => conteudo.categorias.find((item) => item.id === id)?.rotulo ?? id}
      />
      {props.enviando === 'sim' ? (
        <DialogoDoDocumento categorias={conteudo.categorias} aoFechar={props.aoFechar} aoConfirmar={props.aoGuardar} />
      ) : null}
    </>
  );
}
