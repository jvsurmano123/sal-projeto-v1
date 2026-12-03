import type { CanalDaEntrega } from '@central/aplicacao';
import { criarDiaDaFazenda, falha, sucesso } from '@central/dominio';

const PUBLICADA_EM = criarDiaDaFazenda('2026-12-01');

export const resumirComFazendaExemplo: CanalDaEntrega['resumir'] = () => {
  if (!PUBLICADA_EM.ok) return Promise.resolve(falha({ codigo: 'falha_no_servidor' }));
  return Promise.resolve(
    sucesso({
      cliente: 'Agropecuária Exemplo',
      fazenda: 'Fazenda Exemplo',
      publicadaPor: 'Renata Alves',
      publicadaEm: PUBLICADA_EM.valor,
    }),
  );
};
