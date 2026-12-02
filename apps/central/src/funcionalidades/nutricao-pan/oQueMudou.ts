import type { ResumoDoPan } from '@central/aplicacao';
import type { CelulaDoPan, CelulaPlanejada } from '@central/dominio';
import { celulaDoMes } from './exibicao.ts';
import { formatarInteiro, NOMES_DAS_CATEGORIAS, nomeDoMes } from './textos.ts';

type Mudanca = { readonly categoria: string; readonly mes: number; readonly texto: string };

function descreverPlano(celula: CelulaDoPan, nomeDoSuplemento: (id: string) => string): string {
  switch (celula.tipo) {
    case 'suplemento':
      return `${nomeDoSuplemento(celula.suplemento)} ${formatarInteiro(celula.consumo)} g`;
    case 'sem_suplementacao':
      return '“sem suplementação”';
    case 'vazia':
      return 'sem plano';
  }
}

function mudancaDoPlano(antes: CelulaDoPan, depois: CelulaDoPan, nomeDoSuplemento: (id: string) => string): string {
  if (antes.tipo === 'suplemento' && depois.tipo === 'suplemento' && antes.suplemento === depois.suplemento) {
    const nome = nomeDoSuplemento(depois.suplemento);
    return `${nome} ${formatarInteiro(antes.consumo)} → ${formatarInteiro(depois.consumo)} g`;
  }
  return `${descreverPlano(antes, nomeDoSuplemento)} → ${descreverPlano(depois, nomeDoSuplemento)}`;
}

function mudancaDasCabecas(antes: number, depois: number): string {
  if (depois === 0) return 'sem cabeças';
  if (antes === 0) return `${formatarInteiro(depois)} cab`;
  return `${formatarInteiro(antes)} → ${formatarInteiro(depois)} cab`;
}

const SEM_PLANO: CelulaDoPan = { tipo: 'vazia' };

function cabecasDa(planejada: CelulaPlanejada | undefined): number {
  return planejada?.cabecas ?? 0;
}

function planoDa(planejada: CelulaPlanejada | undefined): CelulaDoPan {
  return planejada?.celula ?? SEM_PLANO;
}

function textoDaMudanca(
  antes: CelulaPlanejada | undefined,
  depois: CelulaPlanejada | undefined,
  nomeDoSuplemento: (id: string) => string,
): string {
  const cabecas = [cabecasDa(antes), cabecasDa(depois)] as const;
  const planos = [planoDa(antes), planoDa(depois)] as const;
  const mudouPlano = descreverPlano(planos[0], nomeDoSuplemento) !== descreverPlano(planos[1], nomeDoSuplemento);
  return [
    cabecas[0] === cabecas[1] ? undefined : mudancaDasCabecas(...cabecas),
    mudouPlano ? mudancaDoPlano(...planos, nomeDoSuplemento) : undefined,
  ]
    .filter((parte) => parte !== undefined)
    .join(', ');
}

function mesesSeguidos(meses: ReadonlyArray<number>): string {
  const primeiro = meses[0] ?? 0;
  const ultimo = meses.at(-1) ?? primeiro;
  return primeiro === ultimo ? nomeDoMes(primeiro) : `${nomeDoMes(primeiro)}–${nomeDoMes(ultimo)}`;
}

type Grupo = { readonly mudanca: Mudanca; readonly meses: ReadonlyArray<number> };

function juntarMesesSeguidos(mudancas: ReadonlyArray<Mudanca>): ReadonlyArray<string> {
  const grupos = mudancas.reduce<ReadonlyArray<Grupo>>((juntas, mudanca) => {
    const ultima = juntas.at(-1);
    const continua =
      ultima !== undefined &&
      ultima.mudanca.categoria === mudanca.categoria &&
      ultima.mudanca.texto === mudanca.texto &&
      ultima.meses.at(-1) === mudanca.mes - 1;
    if (continua) return [...juntas.slice(0, -1), { mudanca: ultima.mudanca, meses: [...ultima.meses, mudanca.mes] }];
    return [...juntas, { mudanca, meses: [mudanca.mes] }];
  }, []);
  return grupos.map(({ mudanca, meses }) => `${mudanca.categoria} · ${mesesSeguidos(meses)}: ${mudanca.texto}`);
}

export function oQueMudou(resumo: ResumoDoPan, nomeDoSuplemento: (id: string) => string): ReadonlyArray<string> {
  const anterior = resumo.conteudoAnterior;
  if (anterior === null) return [];
  const ordem = [...new Set(resumo.versao.celulas.map(({ categoria }) => categoria))];
  const mudancas = resumo.alteracoes
    .toSorted((uma, outra) => ordem.indexOf(uma.categoria) - ordem.indexOf(outra.categoria) || uma.mes - outra.mes)
    .map(({ categoria, mes }) => ({
      categoria: NOMES_DAS_CATEGORIAS[categoria],
      mes,
      texto: textoDaMudanca(
        celulaDoMes(anterior, categoria, mes),
        celulaDoMes(resumo.versao, categoria, mes),
        nomeDoSuplemento,
      ),
    }));
  return juntarMesesSeguidos(mudancas);
}
