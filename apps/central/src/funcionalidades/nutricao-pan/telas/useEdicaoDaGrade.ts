import type { CelulaInformada } from '@central/aplicacao';
import type { CategoriaAnimal, VersaoDoPan } from '@central/dominio';
import { useState } from 'react';
import type { AcoesDoPan, ResultadoDaAcao } from '../dados/usePanDaFazenda.ts';
import {
  chaveDoAlvo,
  ehSemSuplementacao,
  lerNumeroDigitado,
  lerTabelaColada,
  motivoDoConsumoInvalido,
  type AlvoDaGrade,
  type CelulaInvalida,
  type PosicaoNaGrade,
} from '../entrada.ts';
import { celulaDoMes } from '../exibicao.ts';
import { SEM_SUPLEMENTACAO } from '../componentes/PainelDaCelula.tsx';
import { mensagemDaFalha } from '../textos.ts';

const ULTIMO_MES = 12;

export type Invalidas = ReadonlyMap<string, readonly [AlvoDaGrade, CelulaInvalida]>;

type Contexto = {
  readonly versao: VersaoDoPan;
  readonly categorias: ReadonlyArray<CategoriaAnimal>;
  readonly acoes: AcoesDoPan;
};

function suplementoParaOConsumo(versao: VersaoDoPan, { categoria, mes }: PosicaoNaGrade): string | undefined {
  for (let anterior = mes; anterior >= 1; anterior -= 1) {
    const celula = celulaDoMes(versao, categoria, anterior)?.celula;
    if (celula?.tipo === 'suplemento') return celula.suplemento;
  }
  return undefined;
}

function celulaDoTexto(versao: VersaoDoPan, alvo: AlvoDaGrade, texto: string): CelulaInformada | CelulaInvalida {
  if (texto.trim() === '') return { tipo: 'vazia' };
  if (ehSemSuplementacao(texto)) return { tipo: 'sem_suplementacao' };
  const consumo = lerNumeroDigitado(texto);
  if (consumo === undefined) return { texto, motivo: motivoDoConsumoInvalido(undefined) };
  const suplementoId = suplementoParaOConsumo(versao, alvo);
  if (suplementoId === undefined) return { texto, motivo: 'escolha o suplemento' };
  return { tipo: 'suplemento', suplementoId, consumo };
}

function ehInvalida(celula: CelulaInformada | CelulaInvalida): celula is CelulaInvalida {
  return 'motivo' in celula;
}

async function colarTabela(
  grade: {
    readonly categorias: ReadonlyArray<CategoriaAnimal>;
    readonly informar: (alvo: AlvoDaGrade, texto: string) => Promise<void>;
  },
  inicio: AlvoDaGrade,
  texto: string,
) {
  const primeiraCategoria = grade.categorias.indexOf(inicio.categoria);
  for (const [deslocamento, valores] of lerTabelaColada(texto).entries()) {
    const categoria = grade.categorias[primeiraCategoria + deslocamento];
    if (categoria === undefined) return;
    for (const [coluna, valor] of valores.entries()) {
      const mes = inicio.mes + coluna;
      if (mes <= ULTIMO_MES) await grade.informar({ linha: inicio.linha, categoria, mes }, valor);
    }
  }
}

export function useEdicaoDaGrade({ versao, categorias, acoes }: Contexto) {
  const [invalidas, setInvalidas] = useState<Invalidas>(new Map());
  const [aviso, setAviso] = useState<string | undefined>(undefined);

  const marcar = (alvo: AlvoDaGrade, invalida: CelulaInvalida | undefined) => {
    setInvalidas((atuais) => {
      const novas = new Map(atuais);
      if (invalida === undefined) novas.delete(chaveDoAlvo(alvo));
      else novas.set(chaveDoAlvo(alvo), [alvo, invalida]);
      return novas;
    });
  };

  const tratar = (alvo: AlvoDaGrade, resultado: ResultadoDaAcao, invalida: CelulaInvalida) => {
    if (resultado.ok) {
      marcar(alvo, undefined);
      return;
    }
    const invalidoPeloDominio = ['gramas_por_cabeca_dia_invalidas', 'cabecas_invalidas'].includes(
      resultado.erro.codigo,
    );
    if (invalidoPeloDominio) marcar(alvo, invalida);
    else setAviso(mensagemDaFalha(resultado.erro.codigo));
  };

  const informarCabecas = async (alvo: AlvoDaGrade, texto: string) => {
    const cabecas = lerNumeroDigitado(texto);
    const invalida = { texto, motivo: 'inteiro ≥ 0' };
    if (cabecas === undefined) {
      marcar(alvo, invalida);
      return;
    }
    tratar(alvo, await acoes.editarCabecas(alvo.categoria, alvo.mes, cabecas), invalida);
  };

  const informarPlano = async (alvo: AlvoDaGrade, texto: string) => {
    const celula = celulaDoTexto(versao, alvo, texto);
    if (ehInvalida(celula)) {
      marcar(alvo, celula);
      return;
    }
    const consumo = celula.tipo === 'suplemento' ? celula.consumo : undefined;
    tratar(alvo, await acoes.editarCelula(alvo.categoria, alvo.mes, celula), {
      texto,
      motivo: motivoDoConsumoInvalido(consumo),
    });
  };

  const informar = (alvo: AlvoDaGrade, texto: string) =>
    alvo.linha === 'cabecas' ? informarCabecas(alvo, texto) : informarPlano(alvo, texto);

  const colar = (inicio: AlvoDaGrade, texto: string) => colarTabela({ categorias, informar }, inicio, texto);

  const escolherSuplemento = async (alvo: PosicaoNaGrade, escolha: string) => {
    const celula: CelulaInformada =
      escolha === SEM_SUPLEMENTACAO ? { tipo: 'sem_suplementacao' } : { tipo: 'suplemento', suplementoId: escolha };
    const resultado = await acoes.editarCelula(alvo.categoria, alvo.mes, celula);
    if (resultado.ok) marcar({ linha: 'plano', ...alvo }, undefined);
    else setAviso(mensagemDaFalha(resultado.erro.codigo));
  };

  return { invalidas, aviso, setAviso, informar, colar, escolherSuplemento };
}
