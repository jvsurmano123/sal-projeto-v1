import type { FatoDoCampo, InsumoDoCampo } from '@central/dominio';
import { numero } from '../../../componentes/formatos.ts';
import { lerQuantidade } from './numeros.ts';
import { faltaEncurtar } from '../../../componentes/limiteDoTexto.ts';

export type EntradaDaContagem = { readonly contado: string; readonly motivo: string };

export type LinhaCalculada = {
  readonly insumo: InsumoDoCampo;
  readonly entrada: EntradaDaContagem;
  readonly contado: number | null;
  readonly diferenca: number | null;
};

export type ResumoDaContagem = {
  readonly linhas: ReadonlyArray<LinhaCalculada>;
  readonly ajustes: ReadonlyArray<LinhaCalculada>;
  readonly soma: number;
  readonly oQueFalta: string | undefined;
};

const VAZIA: EntradaDaContagem = { contado: '', motivo: '' };

const MILESIMOS = 1000;

export function diferencaDaContagem(insumo: InsumoDoCampo, contado: number | null): number | null {
  return contado === null ? null : Math.round((contado - insumo.quilos) * MILESIMOS) / MILESIMOS;
}

export function comSinal(diferenca: number): string {
  const sinal = diferenca > 0 ? '+' : diferenca < 0 ? '−' : '';
  return `${sinal}${numero(Math.abs(diferenca), 1)} kg`;
}

function contadoValido(texto: string): number | null {
  const lido = lerQuantidade(texto);
  return lido !== null && lido >= 0 ? lido : null;
}

export function resumoDaContagem(
  insumos: ReadonlyArray<InsumoDoCampo>,
  entradas: Readonly<Record<string, EntradaDaContagem>>,
): ResumoDaContagem {
  const linhas = insumos.map((insumo): LinhaCalculada => {
    const entrada = entradas[insumo.id] ?? VAZIA;
    const contado = contadoValido(entrada.contado);
    return { insumo, entrada, contado, diferenca: diferencaDaContagem(insumo, contado) };
  });
  const ajustes = linhas.filter(({ diferenca }) => diferenca !== null && diferenca !== 0);
  return {
    linhas,
    ajustes,
    soma: ajustes.reduce((soma, { diferenca }) => soma + (diferenca ?? 0), 0),
    oQueFalta: faltaNaContagem(ajustes),
  };
}

function faltaNaContagem(ajustes: ReadonlyArray<LinhaCalculada>): string | undefined {
  if (ajustes.length === 0) return 'Conte e informe o que tem no depósito';
  if (ajustes.some(({ entrada }) => entrada.motivo.trim() === '')) return 'Escreva o motivo de cada ajuste';
  return faltaEncurtar(...ajustes.map(({ entrada }) => entrada.motivo));
}

export function fatosDaContagem(ajustes: ReadonlyArray<LinhaCalculada>): ReadonlyArray<FatoDoCampo> {
  return ajustes.flatMap(({ insumo, contado, entrada }): ReadonlyArray<FatoDoCampo> =>
    contado === null
      ? []
      : [
          {
            tipo: 'estoque_ajuste',
            payload: {
              insumoId: insumo.id,
              quilosContados: contado,
              saldoNaContagem: insumo.quilos,
              motivo: entrada.motivo.trim(),
            },
          },
        ],
  );
}

export function rotuloDaContagem(resumo: ResumoDaContagem, destino: 'direto' | 'com_aprovacao'): string {
  const total = resumo.ajustes.length;
  const verbo = destino === 'com_aprovacao' ? 'Enviar para aprovação' : 'Salvar contagem';
  return `${verbo} · ${String(total)} ${total === 1 ? 'ajuste' : 'ajustes'} · ${comSinal(resumo.soma)}`;
}
