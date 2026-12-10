import { calendarioDasEpocas, criarDias, criarMesDoAno } from '@central/dominio';
import { describe, expect, it } from 'vitest';
import { entradasDoPlanoTaticoNoBalanco, entradasPublicadasDoPlanoTatico } from './planoTaticoDoBalanco.ts';

function calendario() {
  const mes = criarMesDoAno(11);
  const dias = criarDias(150);
  if (!mes.ok || !dias.ok) throw new Error('premissas do teste inválidas');
  const lido = calendarioDasEpocas({ ano: 2026, mesDeInicioDasAguas: mes.valor, diasDeSafra: dias.valor });
  if (!lido.ok) throw new Error('calendário do teste inválido');
  return lido.valor;
}

describe('D-105 · D-1026 · entradas publicadas do Plano Tático no balanço mensal', () => {
  it('ignora a cancelada e a de fora da safra, e usa a categoria só quando ela é conhecida', () => {
    const publicadas = entradasPublicadasDoPlanoTatico({
      entradas: [
        { data: '2026-03-10', cabecas: 20, situacao: 'planejada' },
        { data: '2026-04-10', cabecas: 15, situacao: 'realizada', categoria: 'boi_magro' },
        { data: '2026-05-10', cabecas: 30, situacao: 'cancelada' },
        { data: '2030-01-10', cabecas: 10, situacao: 'planejada' },
        { data: '2026-06-10', cabecas: 5, situacao: 'planejada', categoria: 'inexistente' },
      ],
    });

    const entradas = entradasDoPlanoTaticoNoBalanco(publicadas, calendario());

    expect(entradas.map((entrada) => [entrada.mesDeEntrada, entrada.cabecas, entrada.categoria])).toEqual([
      [3, 20, undefined],
      [4, 15, 'boi_magro'],
      [6, 5, undefined],
    ]);
  });

  it('conteúdo sem lista de entradas não vira entrada', () => {
    expect(entradasPublicadasDoPlanoTatico(null)).toEqual([]);
    expect(entradasPublicadasDoPlanoTatico({ entradas: 'x' })).toEqual([]);
  });
});
