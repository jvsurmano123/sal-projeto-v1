import type { DadosDoCofreDaTelaDeDocumentos } from '@central/aplicacao';
import { cn } from '@central/ui';
import { useState } from 'react';
import { DialogoDoDocumento } from './DialogoDoDocumento.tsx';
import { TabelaDoCofre } from './TabelaDoCofre.tsx';

function ItemDaLista(props: {
  readonly ativo: 'sim' | 'nao';
  readonly aoEscolher: () => void;
  readonly children: string;
}) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={props.ativo === 'sim'}
        onClick={props.aoEscolher}
        className={cn(
          'min-h-11 w-full cursor-pointer px-3 py-2 text-left text-sm leading-5 text-foreground hover:bg-secondary',
          props.ativo === 'sim' && 'bg-secondary font-semibold',
        )}
      >
        {props.children}
      </button>
    </li>
  );
}

export function CorpoDoCofre(props: {
  readonly conteudo: DadosDoCofreDaTelaDeDocumentos;
  readonly enviando: 'sim' | 'nao';
  readonly aoFechar: () => void;
  readonly aoGuardar: () => void;
}) {
  const { conteudo } = props;
  const [categoria, setCategoria] = useState('todos');
  const visiveis =
    categoria === 'todos' ? conteudo.documentos : conteudo.documentos.filter((item) => item.categoria === categoria);
  const total = conteudo.categorias.reduce((soma, item) => soma + item.quantidade, 0);
  return (
    <>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[220px_minmax(0,1fr)]">
        <ul aria-label="Categoria do documento" className="flex flex-col self-start">
          <ItemDaLista
            ativo={categoria === 'todos' ? 'sim' : 'nao'}
            aoEscolher={() => {
              setCategoria('todos');
            }}
          >
            {`Todos · ${String(total)}`}
          </ItemDaLista>
          {conteudo.categorias.map((item) => (
            <ItemDaLista
              key={item.id}
              ativo={categoria === item.id ? 'sim' : 'nao'}
              aoEscolher={() => {
                setCategoria(item.id);
              }}
            >
              {`${item.rotulo} · ${String(item.quantidade)}`}
            </ItemDaLista>
          ))}
        </ul>
        <TabelaDoCofre documentos={visiveis} />
      </div>
      {props.enviando === 'sim' ? (
        <DialogoDoDocumento categorias={conteudo.categorias} aoFechar={props.aoFechar} aoConfirmar={props.aoGuardar} />
      ) : null}
    </>
  );
}
