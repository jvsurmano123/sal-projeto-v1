import { codigoProvisorioValido } from '@central/dominio';

export type EstadoDoPrimeiroAcesso = {
  readonly usuario: string;
  readonly codigo: string;
  readonly voltar: string;
};

function textoDe(estado: object, chave: keyof EstadoDoPrimeiroAcesso): string | undefined {
  const valor: unknown = Reflect.get(estado, chave);
  return typeof valor === 'string' ? valor : undefined;
}

export function lerEstadoDoPrimeiroAcesso(estado: unknown): EstadoDoPrimeiroAcesso | undefined {
  if (typeof estado !== 'object' || estado === null) return undefined;
  const usuario = textoDe(estado, 'usuario');
  const codigo = textoDe(estado, 'codigo');
  const voltar = textoDe(estado, 'voltar');
  if (usuario === undefined || usuario === '' || voltar === undefined) return undefined;
  if (codigo === undefined || !codigoProvisorioValido(codigo)) return undefined;
  return { usuario, codigo, voltar };
}
