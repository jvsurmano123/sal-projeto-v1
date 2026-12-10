import type { CategoriaDoCalendarioDaTelaDePlanos, CelulaDoCalendarioDaTelaDePlanos } from '@central/aplicacao';
import { aplicarModeloSanitario, type ModeloSanitarioPublicado } from '@central/dominio';
import { useState } from 'react';
import { celulaDosItens, itensDoRascunho, itensMovidos } from './calculosDoCalendario.ts';

export type Alvo = { readonly categoriaId: string; readonly mes: number };

export function alterada(texto: string): CelulaDoCalendarioDaTelaDePlanos {
  return { texto, itens: [], obrigatoria: 'nao', alterada: 'sim', erro: null };
}

export function copiaDa(
  celula: CelulaDoCalendarioDaTelaDePlanos,
  destino: Partial<Alvo>,
): CelulaDoCalendarioDaTelaDePlanos {
  return { ...alterada(celula.texto), itens: itensMovidos(celula.itens, destino) };
}

export function comCelula(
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

export function contarAlteradas(categorias: readonly CategoriaDoCalendarioDaTelaDePlanos[]) {
  return categorias.flatMap((categoria) => categoria.celulas).filter((celula) => celula?.alterada === 'sim').length;
}

export type Categorias = readonly CategoriaDoCalendarioDaTelaDePlanos[];

type Produto = { readonly id: string; readonly nome: string };

export type ResultadoDaAplicacaoDoModelo = {
  readonly novasCelulas: number;
  readonly semProduto: number;
};

function chaveDoItem(item: { readonly categoriaId: string; readonly mes: number; readonly produtoId: string }): string {
  return `${item.categoriaId}|${String(item.mes)}|${item.produtoId}`;
}

function chaveDaCelula(item: { readonly categoriaId: string; readonly mes: number }): string {
  return `${item.categoriaId}|${String(item.mes)}`;
}

export function aplicarModeloNoRascunho(
  categorias: Categorias,
  modelo: ModeloSanitarioPublicado,
  produtos: readonly Produto[],
): { readonly categorias: Categorias; readonly resultado: ResultadoDaAplicacaoDoModelo } {
  const atuais = itensDoRascunho(categorias);
  const aplicacao = aplicarModeloSanitario({
    modelo,
    categorias: categorias.map((categoria) => categoria.id),
    itensAtuais: atuais,
  });
  const conhecidos = new Set(atuais.map(chaveDoItem));
  const novos = aplicacao.itens.filter((item) => !conhecidos.has(chaveDoItem(item)));
  const resultado: ResultadoDaAplicacaoDoModelo = {
    novasCelulas: new Set(novos.map(chaveDaCelula)).size,
    semProduto: aplicacao.semProduto.length,
  };
  if (novos.length === 0) return { categorias, resultado };
  const comOsItens = categorias.map((categoria) => ({
    ...categoria,
    celulas: categoria.celulas.map((celula, indice) => {
      const doMes = novos.filter((item) => item.categoriaId === categoria.id && item.mes === indice + 1);
      if (doMes.length === 0) return celula;
      return celulaDosItens([...(celula?.itens ?? []), ...doMes], produtos);
    }),
  }));
  return { categorias: comOsItens, resultado };
}

export function copiarMes(categorias: Categorias, de: number, para: number): Categorias {
  return categorias.map((categoria) => ({
    ...categoria,
    celulas: categoria.celulas.map((celula, indice) => {
      const origem = categoria.celulas[de];
      if (indice !== para || celula !== null || origem === null || origem === undefined) return celula;
      return origem.obrigatoria === 'sim' ? celula : copiaDa(origem, { mes: para + 1 });
    }),
  }));
}

export function preencherDeGarrotes(categorias: Categorias, id: string): Categorias {
  const origem = categorias.find((categoria) => categoria.id === 'garrotes' || categoria.nome.startsWith('Garrote'));
  if (origem === undefined) return categorias;
  const celulas = origem.celulas.map((celula) => (celula === null ? null : copiaDa(celula, { categoriaId: id })));
  return categorias.map((categoria) => (categoria.id === id ? { ...categoria, celulas } : categoria));
}

export function useEdicaoDoCalendario(inicial: Categorias) {
  const [categorias, setCategorias] = useState<Categorias>(inicial);
  return {
    categorias,
    mudarCelula: (destino: Alvo, celula: CelulaDoCalendarioDaTelaDePlanos | null) => {
      setCategorias((atual) => comCelula(atual, { id: destino.categoriaId, mes: destino.mes }, celula));
    },
    editarTexto: (categoriaId: string, mes: number, texto: string) => {
      const celula = texto.trim() === '' ? null : alterada(texto.trim());
      setCategorias((atual) => comCelula(atual, { id: categoriaId, mes }, celula));
    },
    preencher: (id: string) => {
      setCategorias((atual) => preencherDeGarrotes(atual, id));
    },
    copiar: (de: number, para: number) => {
      setCategorias((atual) => copiarMes(atual, de, para));
    },
    aplicarModelo: (modelo: ModeloSanitarioPublicado, produtos: readonly Produto[]) => {
      const aplicado = aplicarModeloNoRascunho(categorias, modelo, produtos);
      if (aplicado.resultado.novasCelulas > 0) setCategorias(aplicado.categorias);
      return aplicado.resultado;
    },
  };
}

export type Dialogo = 'modelo' | 'copiar' | 'publicar' | 'nenhum';

export function useDialogoDoCalendario() {
  const [dialogo, setDialogo] = useState<Dialogo>('nenhum');
  const [simulado, setSimulado] = useState<'sim' | 'nao'>('nao');
  return {
    dialogo,
    simulado,
    abrir: (qual: Dialogo) => () => {
      setDialogo(qual);
    },
    simular: () => {
      setDialogo('nenhum');
      setSimulado('sim');
    },
  };
}
