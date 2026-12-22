import type { EstadoDoRegistro } from '@central/aplicacao';
import type { ChecagemDoAparelho } from '../../dados/useAparelhoDoCampo.ts';
import type { ConexaoDoCampo } from '../prontidao.ts';

export const AVISO_DO_REGISTRO =
  'Você pode lançar. Se outra pessoa entrar neste aparelho, seus lançamentos só sobem quando você entrar de novo aqui.';

const NAO_ABRE: Readonly<Record<ConexaoDoCampo, string>> = {
  com_internet: 'A Central ainda não abre sem sinal. Abra de novo agora, com internet.',
  sem_internet: 'A Central ainda não abre sem sinal. Quando tiver internet, abra de novo. Não feche agora.',
};

export function textoDeAbrirSemSinal(
  checagem: ChecagemDoAparelho,
  { conexao, guardados }: { readonly conexao: ConexaoDoCampo; readonly guardados: number },
): string {
  if (checagem === 'sim') return 'A Central abre sem sinal neste aparelho.';
  if (checagem === 'nao') return NAO_ABRE[conexao];
  const antes = guardados > 0 ? ' Antes, envie por aqui o que está guardado.' : '';
  return `Este navegador não garante que a Central abre sem sinal. Com internet, abra a Central no Chrome ou, no iPhone, no Safari.${antes}`;
}

export type TextoDoRegistro = {
  readonly tipo: 'ok' | 'registrando' | 'espera_internet' | 'nao_registrado';
  readonly selo: string;
  readonly texto: string;
};

const REGISTRADO: TextoDoRegistro = { tipo: 'ok', selo: 'Ok', texto: 'Este aparelho está no seu nome.' };

const TEXTO_DO_REGISTRO: Readonly<Record<EstadoDoRegistro, Readonly<Record<ConexaoDoCampo, TextoDoRegistro>>>> = {
  registrado: { com_internet: REGISTRADO, sem_internet: REGISTRADO },
  tentando: {
    com_internet: {
      tipo: 'registrando',
      selo: 'Registrando',
      texto: 'Registrando este aparelho no seu nome…',
    },
    sem_internet: {
      tipo: 'espera_internet',
      selo: 'Espera internet',
      texto: 'Este aparelho ainda não está no seu nome. Abra a Central com internet para registrar.',
    },
  },
  falhou: {
    com_internet: {
      tipo: 'nao_registrado',
      selo: 'Não registrado',
      texto: 'Não deu para registrar este aparelho no seu nome. Abra a Central de novo para tentar.',
    },
    sem_internet: {
      tipo: 'nao_registrado',
      selo: 'Não registrado',
      texto: 'Não deu para registrar este aparelho no seu nome. Quando tiver internet, abra a Central de novo.',
    },
  },
};

export function textoDoRegistro(registro: EstadoDoRegistro, conexao: ConexaoDoCampo): TextoDoRegistro {
  return TEXTO_DO_REGISTRO[registro][conexao];
}

const TEXTO_DA_PROTECAO: Readonly<Record<ChecagemDoAparelho, string>> = {
  sim: 'Dados protegidos: o celular não apaga sozinho.',
  nao: 'Dados não protegidos: o celular pode apagar se faltar espaço.',
  sem_suporte: 'Este celular não informa se protege os dados. Envie seus lançamentos sempre que tiver internet.',
};

export function textoDaProtecao(protegido: ChecagemDoAparelho): string {
  return TEXTO_DA_PROTECAO[protegido];
}
