import type {
  CategoriaDoCalendarioDaTelaDePlanos,
  CelulaDoCalendarioDaTelaDePlanos,
  DadosDoCalendarioSanitarioDaTelaDePlanos,
} from '@central/aplicacao';
import { BarraDoDocumento, Botao, type AcaoEmAndamento } from '@central/ui';
import { useState } from 'react';
import { AvisoDaGravacao } from '../componentes/AvisoDaGravacao.tsx';
import { celulaDosItens, itensMovidos } from '../componentes/calculosDoCalendario.ts';
import { DialogoDaCelula } from '../componentes/DialogoDaCelula.tsx';
import {
  useGravacaoDoCalendario,
  type AvisoDaGravacao as Aviso,
  type GravacaoDoCalendario,
} from '../componentes/useGravacaoDoCalendario.ts';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { AvisoSimulado } from '../componentes/AvisoSimulado.tsx';
import { DialogoDeCopiarMes, DialogoDeModelo, DialogoDePublicar } from '../componentes/DialogosDoCalendario.tsx';
import { GradeSanitaria, MESES } from '../componentes/GradeSanitaria.tsx';

export const prancheta = 'T-241' as const;

type Dialogo = 'modelo' | 'copiar' | 'publicar' | 'nenhum';

type Alvo = { readonly categoriaId: string; readonly mes: number };

function alterada(texto: string): CelulaDoCalendarioDaTelaDePlanos {
  return { texto, itens: [], obrigatoria: 'nao', alterada: 'sim', erro: null };
}

function copiaDa(celula: CelulaDoCalendarioDaTelaDePlanos, destino: Partial<Alvo>): CelulaDoCalendarioDaTelaDePlanos {
  return { ...alterada(celula.texto), itens: itensMovidos(celula.itens, destino) };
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
      return origem.obrigatoria === 'sim' ? celula : copiaDa(origem, { mes: para + 1 });
    }),
  }));
}

function preencherDeGarrotes(categorias: Categorias, id: string): Categorias {
  const origem = categorias.find((categoria) => categoria.id === 'garrotes' || categoria.nome.startsWith('Garrote'));
  if (origem === undefined) return categorias;
  const celulas = origem.celulas.map((celula) => (celula === null ? null : copiaDa(celula, { categoriaId: id })));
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
  readonly aoPublicar: () => void;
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
        aoPublicar={props.aoPublicar}
      />
    );
  }
  return null;
}

function CelulaAberta(props: {
  readonly conteudo: DadosDoCalendarioSanitarioDaTelaDePlanos;
  readonly categorias: Categorias;
  readonly alvo: Alvo | undefined;
  readonly aoFechar: () => void;
  readonly aoAplicar: (alvo: Alvo, celula: CelulaDoCalendarioDaTelaDePlanos | null) => void;
}) {
  const { alvo } = props;
  if (alvo === undefined) return null;
  const categoria = props.categorias.find((atual) => atual.id === alvo.categoriaId);
  const celula = categoria?.celulas[alvo.mes];
  return (
    <DialogoDaCelula
      rotulo={`${categoria?.nome ?? ''} · ${MESES[alvo.mes] ?? ''}`}
      alvo={{ categoriaId: alvo.categoriaId, mes: alvo.mes + 1 }}
      itens={celula?.itens ?? []}
      produtos={props.conteudo.produtos}
      aoFechar={props.aoFechar}
      aoAplicar={(itens) => {
        props.aoAplicar(alvo, celulaDosItens(itens, props.conteudo.produtos));
      }}
    />
  );
}

function BarraDoCalendario(props: {
  readonly conteudo: DadosDoCalendarioSanitarioDaTelaDePlanos;
  readonly alteracoes: number;
  readonly acao: AcaoEmAndamento;
  readonly modelo: 'sim' | 'nao';
  readonly aoModelo: () => void;
  readonly aoSalvar: () => void;
  readonly aoPublicar: () => void;
}) {
  const { conteudo } = props;
  return (
    <BarraDoDocumento
      documento={conteudo.titulo}
      alteracoes={props.alteracoes}
      versaoBase={conteudo.versaoPublicada}
      detalheDaBase={`modelo “${conteudo.modeloDeBase}” · substitui a ${conteudo.substitui}`}
      acaoEmAndamento={props.acao}
      acoes={
        props.modelo === 'sim' ? (
          <Botao variante="secundario" onClick={props.aoModelo}>
            Aplicar modelo…
          </Botao>
        ) : null
      }
      aoSalvar={props.aoSalvar}
      aoPublicar={props.aoPublicar}
    />
  );
}

function Corpo(props: {
  readonly conteudo: DadosDoCalendarioSanitarioDaTelaDePlanos;
  readonly gravacao: GravacaoDoCalendario | undefined;
}) {
  const { conteudo, gravacao } = props;
  const [categorias, setCategorias] = useState<Categorias>(conteudo.categorias);
  const [dialogo, setDialogo] = useState<Dialogo>('nenhum');
  const [alvo, setAlvo] = useState<Alvo>();
  const [simulado, setSimulado] = useState<'sim' | 'nao'>('nao');
  const abrir = (qual: Dialogo) => () => {
    setDialogo(qual);
  };
  const simular = () => {
    setDialogo('nenhum');
    setSimulado('sim');
  };
  const gravar = useGravacaoDoCalendario(conteudo, gravacao, simular);
  const mudarCelula = (destino: Alvo, celula: CelulaDoCalendarioDaTelaDePlanos | null) => {
    setCategorias((atual) => comCelula(atual, { id: destino.categoriaId, mes: destino.mes }, celula));
  };
  return (
    <>
      <BarraDoCalendario
        conteudo={conteudo}
        alteracoes={contarAlteradas(categorias)}
        acao={gravar.acao}
        modelo={gravacao === undefined ? 'sim' : 'nao'}
        aoModelo={abrir('modelo')}
        aoSalvar={() => {
          gravar.salvar(categorias);
        }}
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
          mudarCelula({ categoriaId: id, mes }, texto.trim() === '' ? null : alterada(texto.trim()));
        }}
        {...(gravacao === undefined
          ? {}
          : {
              aoAbrirCelula: (categoriaId: string, mes: number) => {
                setAlvo({ categoriaId, mes });
              },
            })}
      />
      <AvisoSimulado ativo={simulado} />
      <CelulaAberta
        conteudo={conteudo}
        categorias={categorias}
        alvo={alvo}
        aoFechar={() => {
          setAlvo(undefined);
        }}
        aoAplicar={(destino, celula) => {
          mudarCelula(destino, celula);
          setAlvo(undefined);
        }}
      />
      <Dialogos
        conteudo={conteudo}
        categorias={categorias}
        dialogo={dialogo}
        aoFechar={abrir('nenhum')}
        aoSimular={simular}
        aoPublicar={() => {
          setDialogo('nenhum');
          gravar.publicar(categorias);
        }}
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
  const [aviso, setAviso] = useState<Aviso>();
  const gravador = paginaDoCliente.planos.gravacaoDoCalendarioSanitario;
  const real = leitura.estado.tipo === 'pronta' && leitura.estado.origem === 'real';
  const gravacao =
    real && gravador !== undefined
      ? { gravador, fazendaId: leitura.fazendaId, recarregar: leitura.tentarDeNovo, aoAvisar: setAviso }
      : undefined;
  return (
    <PaginaDaAba titulo="Calendário sanitário" leitura={leitura}>
      {(conteudo) => (
        <>
          <AvisoDaGravacao aviso={aviso} />
          <Corpo conteudo={conteudo} gravacao={gravacao} />
        </>
      )}
    </PaginaDaAba>
  );
}
