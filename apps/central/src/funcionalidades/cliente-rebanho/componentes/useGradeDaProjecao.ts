import type { DadosDaProjecaoDaTelaDeRebanho } from '@central/aplicacao';
import { useState } from 'react';
import { somar } from './formatar.ts';

function chave(categoria: string, mes: number) {
  return `${categoria}|${String(mes)}`;
}

export type GradeDaProjecao = {
  readonly valor: (categoria: string, mes: number) => number;
  readonly alterada: (categoria: string, mes: number) => 'sim' | 'nao';
  readonly alterar: (categoria: string, mes: number, novo: number) => void;
  readonly totalDoMes: (mes: number) => number;
  readonly alteracoes: number;
};

export function useGradeDaProjecao(projecao: DadosDaProjecaoDaTelaDeRebanho): GradeDaProjecao {
  const [valores, setValores] = useState<Readonly<Record<string, number>>>({});
  const [alteradas, setAlteradas] = useState<ReadonlySet<string>>(
    () => new Set(projecao.alteradas.map((celula) => chave(celula.categoria, celula.mes))),
  );
  const valor = (categoria: string, mes: number) =>
    valores[chave(categoria, mes)] ?? projecao.categorias.find((item) => item.nome === categoria)?.meses[mes] ?? 0;
  return {
    valor,
    alterada: (categoria, mes) => (alteradas.has(chave(categoria, mes)) ? 'sim' : 'nao'),
    alterar: (categoria, mes, novo) => {
      const original = projecao.categorias.find((item) => item.nome === categoria)?.meses[mes];
      const proxima = new Set(alteradas);
      if (original === novo) proxima.delete(chave(categoria, mes));
      else proxima.add(chave(categoria, mes));
      setValores({ ...valores, [chave(categoria, mes)]: novo });
      setAlteradas(proxima);
    },
    totalDoMes: (mes) => somar(projecao.categorias.map((categoria) => valor(categoria.nome, mes))),
    alteracoes: alteradas.size,
  };
}
