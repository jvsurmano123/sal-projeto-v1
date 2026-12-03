export function numeroDe(texto: string) {
  return Number(texto.trim().replace(',', '.'));
}

export function erroDoPeso(texto: string) {
  const valor = numeroDe(texto);
  if (texto.trim() === '' || !Number.isFinite(valor) || valor <= 0)
    return 'Informe o peso do saco em kg (maior que zero).';
  return valor > 100 ? 'Peso acima de 100 kg por saco: confira o valor.' : undefined;
}

export function erroDaCapacidade(texto: string) {
  const valor = numeroDe(texto);
  if (texto.trim() === '' || !Number.isInteger(valor) || valor < 1)
    return 'Informe quantos sacos cabem por viagem (mínimo 1).';
  return undefined;
}
