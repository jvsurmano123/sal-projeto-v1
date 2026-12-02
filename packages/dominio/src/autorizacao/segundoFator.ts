import { paraInstante, type Instante } from '../compartilhado/datas.ts';

export const LIMITE_DE_CODIGOS_ERRADOS = 5;
export const HORAS_DA_CONFIRMACAO_SEM_CONFIAR = 12;
export const DIAS_DE_CONFIANCA_NO_APARELHO = 30;

const MILISSEGUNDOS_POR_HORA = 3_600_000;
const HORAS_POR_DIA = 24;
const FORMATO_DO_CODIGO_DO_AUTENTICADOR = /^\d{6}$/;
const FORMATO_DO_CODIGO_DE_RESERVA = /^[A-HJ-NP-Z2-9]{10}$/;

export type EtapaDoSegundoFator = 'configurar' | 'pedir_codigo';

export type SegundoFatorDaSessao =
  { readonly tipo: 'confirmado' } | { readonly tipo: 'pendente'; readonly etapa: EtapaDoSegundoFator };

export type SituacaoDoSegundoFatorNaConta = {
  readonly temAutenticadorConfirmado: boolean;
  readonly confirmadoEm: Instante | undefined;
  readonly confiarNoAparelhoAte: Instante | undefined;
  readonly agora: Instante;
};

export type ContagemDeCodigosErrados = {
  readonly errosSeguidos: number;
  readonly pedirNovoLogin: boolean;
};

export function decidirSegundoFator(situacao: SituacaoDoSegundoFatorNaConta): SegundoFatorDaSessao {
  if (!situacao.temAutenticadorConfirmado) return { tipo: 'pendente', etapa: 'configurar' };
  if (situacao.confirmadoEm === undefined) return { tipo: 'pendente', etapa: 'pedir_codigo' };
  const horasDesdeAConfirmacao = (situacao.agora - situacao.confirmadoEm) / MILISSEGUNDOS_POR_HORA;
  const confirmouHaPouco = horasDesdeAConfirmacao <= HORAS_DA_CONFIRMACAO_SEM_CONFIAR;
  const aparelhoConfiavel =
    situacao.confiarNoAparelhoAte !== undefined && situacao.agora <= situacao.confiarNoAparelhoAte;
  return confirmouHaPouco || aparelhoConfiavel ? { tipo: 'confirmado' } : { tipo: 'pendente', etapa: 'pedir_codigo' };
}

export function confiarNoAparelhoAte(confirmadoEm: Instante): Instante {
  return paraInstante(confirmadoEm + DIAS_DE_CONFIANCA_NO_APARELHO * HORAS_POR_DIA * MILISSEGUNDOS_POR_HORA);
}

export function contarCodigoErrado(errosAnteriores: number): ContagemDeCodigosErrados {
  const errosSeguidos = errosAnteriores + 1;
  return { errosSeguidos, pedirNovoLogin: errosSeguidos >= LIMITE_DE_CODIGOS_ERRADOS };
}

export function limparCodigoDoAutenticador(digitado: string): string | undefined {
  const limpo = digitado.replace(/\s/g, '');
  return FORMATO_DO_CODIGO_DO_AUTENTICADOR.test(limpo) ? limpo : undefined;
}

export function limparCodigoDeReserva(digitado: string): string | undefined {
  const limpo = digitado.replace(/[\s-]/g, '').toUpperCase();
  return FORMATO_DO_CODIGO_DE_RESERVA.test(limpo) ? limpo : undefined;
}
