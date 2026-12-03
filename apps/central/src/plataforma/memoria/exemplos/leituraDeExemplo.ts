import { sucesso } from '@central/dominio';

export function leituraDeExemplo<T>(valor: T) {
  return () => Promise.resolve(sucesso(valor));
}
