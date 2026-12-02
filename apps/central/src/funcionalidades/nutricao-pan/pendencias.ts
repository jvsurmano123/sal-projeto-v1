import type { VersaoDoPan } from '@central/dominio';
import { explicarConsumoInvalido, type AlvoDaGrade, type CelulaInvalida, type PosicaoNaGrade } from './entrada.ts';
import { formatarInteiro, NOMES_DAS_CATEGORIAS, nomeDoMes } from './textos.ts';

export type PendenciaDoPan = {
  readonly alvo: AlvoDaGrade;
  readonly rotulo: string;
  readonly explicacao: string;
  readonly resumo: string;
};

type Grupo = { readonly categoria: PosicaoNaGrade['categoria']; readonly meses: number[] };

function agruparMesesSeguidos(celulas: ReadonlyArray<PosicaoNaGrade>): ReadonlyArray<Grupo> {
  const grupos: Grupo[] = [];
  [...celulas]
    .sort((uma, outra) => uma.mes - outra.mes)
    .forEach(({ categoria, mes }) => {
      const doMesmo = grupos.find((grupo) => grupo.categoria === categoria && grupo.meses.at(-1) === mes - 1);
      if (doMesmo === undefined) grupos.push({ categoria, meses: [mes] });
      else doMesmo.meses.push(mes);
    });
  return grupos;
}

function rotuloDosMeses(meses: ReadonlyArray<number>): string {
  const primeiro = meses[0] ?? 0;
  const ultimo = meses.at(-1) ?? primeiro;
  return primeiro === ultimo ? nomeDoMes(primeiro) : `${nomeDoMes(primeiro)} a ${nomeDoMes(ultimo)}`;
}

function cabecasNoMes(versao: VersaoDoPan, { categoria, mes }: PosicaoNaGrade): number {
  return versao.celulas.find((celula) => celula.categoria === categoria && celula.mes === mes)?.cabecas ?? 0;
}

function pendenciaSemPlano(versao: VersaoDoPan, grupo: Grupo): PendenciaDoPan {
  const mes = grupo.meses[0] ?? 1;
  const rotulo = `${NOMES_DAS_CATEGORIAS[grupo.categoria]} · ${rotuloDosMeses(grupo.meses)}`;
  const cabecas = formatarInteiro(cabecasNoMes(versao, { categoria: grupo.categoria, mes }));
  return {
    alvo: { linha: 'plano', categoria: grupo.categoria, mes },
    rotulo,
    explicacao: `${cabecas} cab sem plano. Escolha um suplemento ou “sem suplementação”.`,
    resumo: `${rotulo} sem plano`,
  };
}

function pendenciaInvalida(alvo: AlvoDaGrade, invalida: CelulaInvalida): PendenciaDoPan {
  const rotulo = `${NOMES_DAS_CATEGORIAS[alvo.categoria]} · ${nomeDoMes(alvo.mes)}`;
  if (alvo.linha === 'cabecas') {
    return {
      alvo,
      rotulo,
      explicacao: `“${invalida.texto}” não vale. Use um número inteiro de cabeças, 0 ou mais.`,
      resumo: `${rotulo} com ${invalida.texto} cab`,
    };
  }
  return {
    alvo,
    rotulo,
    explicacao: explicarConsumoInvalido(invalida.texto, invalida.motivo),
    resumo: `${rotulo} com ${invalida.texto} g`,
  };
}

export function listarPendencias(
  versao: VersaoDoPan,
  semPlano: ReadonlyArray<PosicaoNaGrade>,
  invalidas: ReadonlyArray<readonly [AlvoDaGrade, CelulaInvalida]>,
): ReadonlyArray<PendenciaDoPan> {
  return [
    ...agruparMesesSeguidos(semPlano).map((grupo) => pendenciaSemPlano(versao, grupo)),
    ...invalidas.map(([alvo, invalida]) => pendenciaInvalida(alvo, invalida)),
  ];
}

export function motivoParaNaoPublicar(pendencias: ReadonlyArray<PendenciaDoPan>): string | undefined {
  if (pendencias.length === 0) return undefined;
  const quantas = pendencias.length === 1 ? '1 pendência' : `${String(pendencias.length)} pendências`;
  return `${quantas}: ${pendencias.map(({ resumo }) => resumo).join('; ')}`;
}
