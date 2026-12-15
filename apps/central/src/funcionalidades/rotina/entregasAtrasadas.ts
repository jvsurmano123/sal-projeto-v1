import { TIPOS_DE_ENTREGA_ATRASADA, type AlertaDaFazenda } from '@central/dominio';

export function entregasAtrasadasDoDia(alertas: ReadonlyArray<AlertaDaFazenda>): ReadonlyArray<AlertaDaFazenda> {
  return alertas.filter(
    (alerta) => alerta.situacao === 'aberto' && TIPOS_DE_ENTREGA_ATRASADA.some((tipo) => tipo === alerta.tipo),
  );
}
