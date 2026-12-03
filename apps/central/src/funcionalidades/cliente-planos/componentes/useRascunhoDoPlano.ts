import type {
  DadosDoPlanoTaticoDaTelaDePlanos,
  EntradaDaTelaDePlanos,
  SistemaDaTelaDePlanos,
} from '@central/aplicacao';
import { useState } from 'react';
import type { DadosDoSistema } from './DialogoDeSistema.tsx';
import type { DadosDaEntrada } from './DialogosDeEntrada.tsx';

type Entradas = readonly EntradaDaTelaDePlanos[];
type Sistemas = readonly SistemaDaTelaDePlanos[];
type Situacao = EntradaDaTelaDePlanos['situacao'];

function entradaNova(entradas: Entradas, nova: DadosDaEntrada): Entradas {
  const entrada: EntradaDaTelaDePlanos = {
    id: `nova-${String(entradas.length)}`,
    ...nova,
    situacao: 'planejada',
    cabecasReais: null,
  };
  return [...entradas, entrada];
}

function entradaEditada(entradas: Entradas, id: string, nova: DadosDaEntrada): Entradas {
  return entradas.map((entrada) => (entrada.id === id ? { ...entrada, ...nova } : entrada));
}

type Mudanca = { readonly id: string; readonly situacao: Situacao; readonly reais: number | undefined };

function situacaoMudada(entradas: Entradas, mudanca: Mudanca): Entradas {
  return entradas.map((entrada) =>
    entrada.id === mudanca.id
      ? { ...entrada, situacao: mudanca.situacao, cabecasReais: mudanca.reais ?? null }
      : entrada,
  );
}

function sistemaAlternado(sistemas: Sistemas, id: string): Sistemas {
  return sistemas.map((sistema) =>
    sistema.id === id ? { ...sistema, ativo: sistema.ativo === 'sim' ? 'nao' : 'sim' } : sistema,
  );
}

export function contarEntradasPorSistema(entradas: Entradas) {
  return entradas.reduce<Record<string, number>>(
    (mapa, entrada) => ({ ...mapa, [entrada.sistemaId]: (mapa[entrada.sistemaId] ?? 0) + 1 }),
    {},
  );
}

export function useRascunhoDoPlano(conteudo: DadosDoPlanoTaticoDaTelaDePlanos) {
  const [entradas, setEntradas] = useState<Entradas>(conteudo.entradas);
  const [sistemas, setSistemas] = useState<Sistemas>(conteudo.sistemas);
  const [alteracoes, setAlteracoes] = useState(conteudo.alteracoes);
  const alterar = <T>(definir: (atualizar: (atual: T) => T) => void, atualizar: (atual: T) => T) => {
    definir(atualizar);
    setAlteracoes((atual) => atual + 1);
  };
  return {
    entradas,
    sistemas,
    alteracoes,
    mudancasDeEntradas: {
      aoAdicionar: (nova: DadosDaEntrada) => {
        alterar(setEntradas, (atual) => entradaNova(atual, nova));
      },
      aoEditar: (id: string, nova: DadosDaEntrada) => {
        alterar(setEntradas, (atual) => entradaEditada(atual, id, nova));
      },
      aoMudarSituacao: (id: string, situacao: Situacao, reais?: number) => {
        alterar(setEntradas, (atual) => situacaoMudada(atual, { id, situacao, reais }));
      },
      aoApagar: (id: string) => {
        alterar(setEntradas, (atual) => atual.filter((entrada) => entrada.id !== id));
      },
    },
    mudancasDeSistemas: {
      aoAlternar: (id: string) => {
        alterar(setSistemas, (atual) => sistemaAlternado(atual, id));
      },
      aoApagar: (id: string) => {
        alterar(setSistemas, (atual) => atual.filter((sistema) => sistema.id !== id));
      },
      aoCriar: (novo: DadosDoSistema) => {
        alterar(setSistemas, (atual) => [
          ...atual,
          { id: `novo-${String(atual.length)}`, ...novo, ativo: 'sim' as const },
        ]);
      },
    },
  };
}
