import type { Fracao } from '../compartilhado/fracao.ts';
import { marcar, type Marca } from '../compartilhado/marca.ts';
import { MESES_DO_ANO } from '../compartilhado/mesDoAno.ts';
import { ehFracao, ehPositivo } from '../compartilhado/numeroMarcado.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import type { Arrobas } from '../rebanho/arrobas.ts';

const TOLERANCIA_DA_SOMA_DA_CURVA = 1e-9;

export type CurvaDeGanhoInformada = {
  readonly ganhoAnualPorCabeca: number;
  readonly pesoDeSaidaEmQuilos: number;
  readonly distribuicaoMensal: readonly number[];
};

type CamposDaCurvaDeGanho = {
  readonly ganhoAnualPorCabeca: Arrobas;
  readonly pesoDeSaidaEmQuilos: number;
  readonly distribuicaoMensal: readonly Fracao[];
};

export type CurvaDeGanho = Marca<CamposDaCurvaDeGanho, 'CurvaDeGanho'>;

export type ErroDeCurvaDeGanho =
  | { readonly codigo: 'ganho_anual_invalido'; readonly informado: number }
  | { readonly codigo: 'peso_de_saida_invalido'; readonly informado: number }
  | { readonly codigo: 'curva_de_ganho_sem_12_meses'; readonly meses: number }
  | { readonly codigo: 'fracao_do_mes_invalida'; readonly mes: number; readonly informado: number }
  | { readonly codigo: 'curva_de_ganho_nao_soma_1'; readonly soma: number };

export function validarCurvaDeGanho(informada: CurvaDeGanhoInformada): Resultado<CurvaDeGanho, ErroDeCurvaDeGanho> {
  const { ganhoAnualPorCabeca, pesoDeSaidaEmQuilos } = informada;
  if (!ehPositivo(ganhoAnualPorCabeca)) {
    return falha({ codigo: 'ganho_anual_invalido', informado: ganhoAnualPorCabeca });
  }
  if (!ehPositivo(pesoDeSaidaEmQuilos)) {
    return falha({ codigo: 'peso_de_saida_invalido', informado: pesoDeSaidaEmQuilos });
  }
  const distribuicaoMensal = validarDistribuicaoMensal(informada.distribuicaoMensal);
  if (!distribuicaoMensal.ok) {
    return distribuicaoMensal;
  }
  return sucesso(
    marcar<CamposDaCurvaDeGanho, 'CurvaDeGanho'>({
      ganhoAnualPorCabeca: marcar<number, 'Arrobas'>(ganhoAnualPorCabeca),
      pesoDeSaidaEmQuilos,
      distribuicaoMensal: distribuicaoMensal.valor,
    }),
  );
}

function validarDistribuicaoMensal(distribuicao: readonly number[]): Resultado<readonly Fracao[], ErroDeCurvaDeGanho> {
  if (distribuicao.length !== MESES_DO_ANO) {
    return falha({ codigo: 'curva_de_ganho_sem_12_meses', meses: distribuicao.length });
  }
  const indiceInvalido = distribuicao.findIndex((fracao) => !ehFracao(fracao));
  const fracaoInvalida = distribuicao[indiceInvalido];
  if (fracaoInvalida !== undefined) {
    return falha({ codigo: 'fracao_do_mes_invalida', mes: indiceInvalido + 1, informado: fracaoInvalida });
  }
  const soma = distribuicao.reduce((total, fracao) => total + fracao, 0);
  if (Math.abs(soma - 1) > TOLERANCIA_DA_SOMA_DA_CURVA) {
    return falha({ codigo: 'curva_de_ganho_nao_soma_1', soma });
  }
  return sucesso(distribuicao.map((fracao) => marcar<number, 'Fracao'>(fracao)));
}
