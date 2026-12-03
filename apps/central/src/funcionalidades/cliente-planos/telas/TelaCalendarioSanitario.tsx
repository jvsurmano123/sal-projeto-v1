import type {
  CategoriaDoCalendarioDaTelaDePlanos,
  CelulaDoCalendarioDaTelaDePlanos,
  DadosDoCalendarioSanitarioDaTelaDePlanos,
} from '@central/aplicacao';
import { BarraDoDocumento, Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { AvisoSimulado } from '../componentes/AvisoSimulado.tsx';
import { DialogoDeCopiarMes, DialogoDeModelo, DialogoDePublicar } from '../componentes/DialogosDoCalendario.tsx';
import { GradeSanitaria } from '../componentes/GradeSanitaria.tsx';

export const prancheta = 'T-241' as const;

type Dialogo = 'modelo' | 'copiar' | 'publicar' | 'nenhum';

function alterada(texto: string): CelulaDoCalendarioDaTelaDePlanos {
  return { texto, itens: [], obrigatoria: 'nao', alterada: 'sim', erro: null };
}

function comCelula(
  categorias: readonly CategoriaDoCalendarioDaTelaDePlanos[],
  alvo: { readonly id: string; readonly mes: number },
  celula: CelulaDoCalendarioDaTelaDePlanos | null,
) {
  return categorias.map((categoria) =>
    categoria.id === alvo.id
      ? { ...categoria, celulas: categoria.celulas.map((atual, indice) => (indice === alvo.mes ? celula : atual)) }
      : categoria,
  );
}

function contarAlteradas(categorias: readonly CategoriaDoCalendarioDaTelaDePlanos[]) {
  return categorias.flatMap((categoria) => categoria.celulas).filter((celula) => celula?.alterada === 'sim').length;
}

type Categorias = readonly CategoriaDoCalendarioDaTelaDePlanos[];

function copiarMes(categorias: Categorias, de: number, para: number): Categorias {
  return categorias.map((categoria) => ({
    ...categoria,
    celulas: categoria.celulas.map((celula, indice) => {
      const origem = categoria.celulas[de];
      if (indice !== para || celula !== null || origem === null || origem === undefined) return celula;
      return origem.obrigatoria === 'sim' ? celula : alterada(origem.texto);
    }),
  }));
}

function preencherDeGarrotes(categorias: Categorias, id: string): Categorias {
  const origem = categorias.find((categoria) => categoria.id === 'garrotes');
  if (origem === undefined) return categorias;
  const celulas = origem.celulas.map((celula) => (celula === null ? null : alterada(celula.texto)));
  return categorias.map((categoria) => (categoria.id === id ? { ...categoria, celulas } : categoria));
}

function LegendaDaGrade({ aoCopiar }: { readonly aoCopiar: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
      <span>
        <strong className="text-foreground">▌Obrigatória</strong> · vem do Padrão Máxima ou da legislação e fica travada
        na grade
      </span>
      <span>• alterada no rascunho</span>
      <span className="grow" />
      <Botao variante="texto" onClick={aoCopiar}>
        Copiar mês →
      </Botao>
    </div>
  );
}

function Dialogos(props: {
  readonly conteudo: DadosDoCalendarioSanitarioDaTelaDePlanos;
  readonly categorias: Categorias;
  readonly dialogo: Dialogo;
  readonly aoFechar: () => void;
  readonly aoSimular: () => void;
  readonly aoCopiar: (de: number, para: number) => void;
}) {
  const { conteudo } = props;
  if (props.dialogo === 'modelo') {
    return <DialogoDeModelo modelos={conteudo.modelos} aoFechar={props.aoFechar} aoConfirmar={props.aoSimular} />;
  }
  if (props.dialogo === 'copiar') return <DialogoDeCopiarMes aoFechar={props.aoFechar} aoConfirmar={props.aoCopiar} />;
  if (props.dialogo === 'publicar') {
    return (
      <DialogoDePublicar
        versao={conteudo.versaoPublicada + 1}
        vigenteDesde={conteudo.vigenteDesde}
        categorias={props.categorias}
        aoFechar={props.aoFechar}
        aoPublicar={props.aoSimular}
      />
    );
  }
  return null;
}

function Corpo({ conteudo }: { readonly conteudo: DadosDoCalendarioSanitarioDaTelaDePlanos }) {
  const [categorias, setCategorias] = useState<Categorias>(conteudo.categorias);
  const [dialogo, setDialogo] = useState<Dialogo>('nenhum');
  const [simulado, setSimulado] = useState<'sim' | 'nao'>('nao');
  const abrir = (qual: Dialogo) => () => {
    setDialogo(qual);
  };
  const simular = () => {
    setDialogo('nenhum');
    setSimulado('sim');
  };
  return (
    <>
      <BarraDoDocumento
        documento={conteudo.titulo}
        alteracoes={contarAlteradas(categorias)}
        versaoBase={conteudo.versaoPublicada}
        detalheDaBase={`modelo “${conteudo.modeloDeBase}” · substitui a ${conteudo.substitui}`}
        acoes={
          <Botao variante="secundario" onClick={abrir('modelo')}>
            Aplicar modelo…
          </Botao>
        }
        aoSalvar={simular}
        aoPublicar={abrir('publicar')}
      />
      <LegendaDaGrade aoCopiar={abrir('copiar')} />
      <GradeSanitaria
        categorias={categorias}
        epocas={conteudo.epocas}
        aoPreencher={(id) => {
          setCategorias((atual) => preencherDeGarrotes(atual, id));
        }}
        aoEditar={(id, mes, texto) => {
          setCategorias((atual) => comCelula(atual, { id, mes }, texto.trim() === '' ? null : alterada(texto.trim())));
        }}
      />
      <AvisoSimulado ativo={simulado} />
      <Dialogos
        conteudo={conteudo}
        categorias={categorias}
        dialogo={dialogo}
        aoFechar={abrir('nenhum')}
        aoSimular={simular}
        aoCopiar={(de, para) => {
          setCategorias((atual) => copiarMes(atual, de, para));
          setDialogo('nenhum');
        }}
      />
    </>
  );
}

export function TelaCalendarioSanitario() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.planos.calendarioSanitario);
  return (
    <PaginaDaAba titulo="Calendário sanitário" leitura={leitura}>
      {(conteudo) => <Corpo conteudo={conteudo} />}
    </PaginaDaAba>
  );
}
