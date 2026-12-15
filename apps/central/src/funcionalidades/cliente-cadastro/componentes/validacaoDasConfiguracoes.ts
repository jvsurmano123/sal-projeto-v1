import { CAPACIDADE_MAXIMA_DO_VEICULO_KG } from '@central/dominio';

export function numeroDe(texto: string) {
  return Number(texto.trim().replace(',', '.'));
}

export function erroDoPeso(texto: string) {
  const valor = numeroDe(texto);
  if (texto.trim() === '' || !Number.isFinite(valor) || valor <= 0)
    return 'Informe o peso do saco em kg (maior que zero).';
  return valor > 100 ? 'Peso acima de 100 kg por saco: confira o valor.' : undefined;
}

export function capacidadeDe(texto: string) {
  return texto.trim() === '' ? null : numeroDe(texto);
}

export function erroDaCapacidade(texto: string) {
  const valor = capacidadeDe(texto);
  if (valor === null) return undefined;
  if (!Number.isFinite(valor) || valor <= 0) return 'Informe a capacidade do veículo em kg (maior que zero).';
  return valor > CAPACIDADE_MAXIMA_DO_VEICULO_KG
    ? `Acima do máximo de ${CAPACIDADE_MAXIMA_DO_VEICULO_KG.toLocaleString('pt-BR')} kg: confira o valor.`
    : undefined;
}
