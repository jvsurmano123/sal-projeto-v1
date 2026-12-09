import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';

export const TAMANHO_MINIMO_DO_NOME_DE_USUARIO = 3;
export const TAMANHO_MAXIMO_DO_NOME_DE_USUARIO = 32;

const FORMATO_DO_NOME_DE_USUARIO = /^[a-z0-9][a-z0-9._-]*$/;
const SEM_ACENTO = /\p{M}/gu;
const FORA_DO_ALFABETO = /[^a-z0-9]+/g;
const PONTAS_COM_PONTO = /^\.+|\.+$/g;

export type ErroDeNomeDeUsuario = { readonly codigo: 'nome_de_usuario_invalido' };

export function normalizarNomeDeUsuario(informado: string): string {
  return informado.trim().toLowerCase();
}

export function sugerirNomeDeUsuario(nome: string): string {
  const base = nome
    .normalize('NFD')
    .replace(SEM_ACENTO, '')
    .toLowerCase()
    .replace(FORA_DO_ALFABETO, '.')
    .replace(PONTAS_COM_PONTO, '')
    .slice(0, TAMANHO_MAXIMO_DO_NOME_DE_USUARIO);

  if (base.length < TAMANHO_MINIMO_DO_NOME_DE_USUARIO) return 'pessoa';
  return base;
}

export function validarNomeDeUsuario(informado: string): Resultado<string, ErroDeNomeDeUsuario> {
  const nome = normalizarNomeDeUsuario(informado);
  if (
    nome.length < TAMANHO_MINIMO_DO_NOME_DE_USUARIO ||
    nome.length > TAMANHO_MAXIMO_DO_NOME_DE_USUARIO ||
    !FORMATO_DO_NOME_DE_USUARIO.test(nome)
  ) {
    return falha({ codigo: 'nome_de_usuario_invalido' });
  }
  return sucesso(nome);
}
