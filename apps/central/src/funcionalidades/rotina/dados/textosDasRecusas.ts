import type { FalhaDoPedidoDeGestao } from '@central/aplicacao';

const DA_FOTO: Readonly<Record<string, string>> = {
  foto_invalida: 'O arquivo desta foto não serve para o relatório. Desmarque esta foto ou tire outra pelo celular.',
  foto_grande_demais: 'Esta foto continua grande demais, mesmo reduzida. Desmarque esta foto para seguir sem ela.',
  dimensao_nao_confere:
    'Esta foto não ficou no tamanho do relatório. Atualize a página e tente de novo. Se continuar, desmarque a foto.',
};
const FOTO_NAO_PREPARADA = 'Esta foto não foi preparada para o relatório. Tente de novo ou desmarque a foto.';

const DA_MEDIDA: Readonly<Record<string, string>> = {
  medida_invalida: 'Uma medida não foi aceita. Use um número de 0 a 99.999, com até 2 casas, e salve de novo.',
  medida_fora_da_escala: 'Um nível está fora da escala. Escolha de 0 a 5 e salve de novo.',
  item_sem_medida:
    'Uma das perguntas não pede medida. Atualize a página para abrir o roteiro certo e responda de novo.',
  medida_repetida: 'O mesmo pasto tem duas medidas. Deixe uma medida por pasto e salve de novo.',
  pasto_obrigatorio: 'Falta dizer o pasto de uma medida. Escolha o pasto e salve de novo.',
};

export function textoDaFotoRecusada(motivo: string): string {
  return DA_FOTO[motivo] ?? FOTO_NAO_PREPARADA;
}

export function textoDaMedidaRecusada(falha: FalhaDoPedidoDeGestao): string | null {
  return falha.codigo === 'recusado' ? (DA_MEDIDA[falha.motivo] ?? null) : null;
}
