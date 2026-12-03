import type { CategoriaDoCalendarioDaTelaDePlanos, CelulaDoCalendarioDaTelaDePlanos } from '@central/aplicacao';
import { cn } from '@central/ui';
import { Lock } from 'lucide-react';
import { useState } from 'react';

export const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'] as const;

type Celula = CelulaDoCalendarioDaTelaDePlanos | null;

function classesDaCelula(celula: Celula) {
  if (celula === null) return 'bg-card';
  if (celula.erro !== null) return 'border-2 border-destructive bg-status-danger-soft text-status-danger';
  if (celula.obrigatoria === 'sim') return 'border-l-4 border-foreground bg-secondary font-semibold';
  if (celula.alterada === 'sim') return 'bg-status-warning-soft';
  return 'bg-card';
}

function Editor(props: {
  readonly inicial: string;
  readonly rotulo: string;
  readonly aoConfirmar: (texto: string) => void;
  readonly aoCancelar: () => void;
}) {
  const [texto, setTexto] = useState(props.inicial);
  return (
    <input
      autoFocus
      aria-label={props.rotulo}
      value={texto}
      onChange={(evento) => {
        setTexto(evento.target.value);
      }}
      onBlur={() => {
        props.aoConfirmar(texto);
      }}
      onKeyDown={(evento) => {
        if (evento.key === 'Enter') props.aoConfirmar(texto);
        if (evento.key === 'Escape') props.aoCancelar();
      }}
      className="h-full min-h-14 w-full border-2 border-primary bg-card px-1 text-xs"
    />
  );
}

function ConteudoDaCelula({ celula }: { readonly celula: Celula }) {
  if (celula === null) return null;
  return (
    <>
      {celula.obrigatoria === 'sim' ? <Lock aria-hidden="true" className="size-3" /> : null}
      <span>
        {celula.texto}
        {celula.alterada === 'sim' && celula.erro === null ? ' •' : ''}
      </span>
    </>
  );
}

function CelulaDaGrade(props: {
  readonly celula: Celula;
  readonly rotulo: string;
  readonly editando: 'sim' | 'nao';
  readonly travada: 'sim' | 'nao';
  readonly aoAbrir: () => void;
  readonly aoFechar: () => void;
  readonly aoConfirmar: (texto: string) => void;
}) {
  const { celula } = props;
  return (
    <td className={cn('h-14 p-0 align-top', classesDaCelula(celula))}>
      {props.editando === 'sim' ? (
        <Editor
          inicial={celula?.texto ?? ''}
          rotulo={`Editar ${props.rotulo}`}
          aoCancelar={props.aoFechar}
          aoConfirmar={(texto) => {
            props.aoFechar();
            if (texto !== (celula?.texto ?? '')) props.aoConfirmar(texto);
          }}
        />
      ) : (
        <button
          type="button"
          disabled={props.travada === 'sim'}
          aria-label={celula === null ? `Preencher ${props.rotulo}` : `${props.rotulo}: ${celula.texto}`}
          onClick={props.aoAbrir}
          className="flex h-full min-h-14 w-full cursor-pointer flex-col items-start px-2 py-1 text-left break-words enabled:hover:bg-secondary disabled:cursor-not-allowed"
        >
          <ConteudoDaCelula celula={celula} />
        </button>
      )}
    </td>
  );
}

function CabecalhoDaGrade({ epocas }: { readonly epocas: readonly ('aguas' | 'seca')[] }) {
  return (
    <thead>
      <tr>
        <th scope="col" className="bg-card" />
        {epocas.map((epoca, indice) => (
          <th
            key={MESES[indice]}
            scope="col"
            className={cn(
              'px-2 py-1 text-left text-xs font-semibold',
              epoca === 'seca' ? 'bg-status-warning-soft text-status-warning' : 'bg-status-info-soft text-status-info',
            )}
          >
            {epoca === 'seca' ? 'Seca' : 'Águas'}
          </th>
        ))}
      </tr>
      <tr className="bg-secondary text-muted-foreground">
        <th scope="col" className="px-3 py-2">
          Categoria
        </th>
        {MESES.map((mes) => (
          <th key={mes} scope="col" className="px-2 py-2 text-center font-semibold">
            {mes}
          </th>
        ))}
      </tr>
    </thead>
  );
}

function LinhaVazia(props: { readonly aoPreencher: () => void }) {
  return (
    <td colSpan={12} className="p-1">
      <div className="flex flex-wrap items-center gap-3 border border-dashed border-muted-foreground px-3 py-3 text-[13px]">
        <span className="font-semibold text-destructive">Sem calendário para esta categoria</span>
        <button
          type="button"
          onClick={props.aoPreencher}
          className="min-h-11 cursor-pointer text-primary hover:underline lg:min-h-0"
        >
          Preencher a partir de Garrotes e novilhas →
        </button>
      </div>
    </td>
  );
}

type AcoesDaGrade = {
  readonly aoEditar: (categoria: string, mes: number, texto: string) => void;
  readonly aoPreencher: (categoria: string) => void;
  readonly aoAbrirCelula?: (categoria: string, mes: number) => void;
};

function LinhaDaCategoria(props: AcoesDaGrade & { readonly categoria: CategoriaDoCalendarioDaTelaDePlanos }) {
  const { categoria } = props;
  const [aberta, setAberta] = useState<number | undefined>();
  const vazia = props.aoAbrirCelula === undefined && categoria.celulas.every((celula) => celula === null);
  return (
    <tr className="border-t border-border align-top">
      <th scope="row" className="px-3 py-2 text-left">
        <span className="block text-[13px] font-semibold">{categoria.nome}</span>
        <span className="font-normal text-muted-foreground">{categoria.detalhe}</span>
      </th>
      {vazia ? (
        <LinhaVazia
          aoPreencher={() => {
            props.aoPreencher(categoria.id);
          }}
        />
      ) : (
        categoria.celulas.map((celula, mes) => (
          <CelulaDaGrade
            key={MESES[mes]}
            celula={celula}
            rotulo={`${categoria.nome}, ${MESES[mes] ?? ''}`}
            editando={aberta === mes ? 'sim' : 'nao'}
            travada={celula?.obrigatoria === 'sim' && props.aoAbrirCelula === undefined ? 'sim' : 'nao'}
            aoAbrir={() => {
              if (props.aoAbrirCelula === undefined) setAberta(mes);
              else props.aoAbrirCelula(categoria.id, mes);
            }}
            aoFechar={() => {
              setAberta(undefined);
            }}
            aoConfirmar={(texto) => {
              props.aoEditar(categoria.id, mes, texto);
            }}
          />
        ))
      )}
    </tr>
  );
}

export function GradeSanitaria(
  props: AcoesDaGrade & {
    readonly categorias: readonly CategoriaDoCalendarioDaTelaDePlanos[];
    readonly epocas: readonly ('aguas' | 'seca')[];
  },
) {
  return (
    <div className="overflow-x-auto border border-border bg-card">
      <table
        aria-label="Calendário sanitário por categoria e mês"
        className="w-full min-w-[960px] table-fixed border-collapse text-left text-xs"
      >
        <colgroup>
          <col className="w-40" />
          {MESES.map((mes) => (
            <col key={mes} />
          ))}
        </colgroup>
        <CabecalhoDaGrade epocas={props.epocas} />
        <tbody>
          {props.categorias.map((categoria) => (
            <LinhaDaCategoria
              key={categoria.id}
              categoria={categoria}
              aoEditar={props.aoEditar}
              aoPreencher={props.aoPreencher}
              {...(props.aoAbrirCelula === undefined ? {} : { aoAbrirCelula: props.aoAbrirCelula })}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
