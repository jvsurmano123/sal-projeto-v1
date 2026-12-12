import { describe, expect, it } from 'vitest';
import { sugestaoParaAFazenda } from './leitorDaGestaoSupabase.ts';

describe('D-1029 · leitura das sugestões pela fazenda', () => {
  it('a fazenda lê só as sugestões enviadas e decididas, nunca as marcas', () => {
    const linha = {
      id: 's1',
      titulo: 'Fora da faixa · Cocho do Buriti · 03/12',
      descricao: '7 sacos para uma instrução de 2 sacos (o limite é 6).',
      sugestao: 'Corrigir para 4 sacos',
      situacao: 'sugerida',
      sugerido_por: 'consultora',
      decidido_por: null,
      decidido_em: null,
      motivo: null,
    };
    expect(sugestaoParaAFazenda(linha)).toEqual([
      {
        id: 's1',
        titulo: linha.titulo,
        descricao: linha.descricao,
        sugestao: 'Corrigir para 4 sacos',
        situacao: 'sugerida',
        sugeridoPor: 'consultora',
        decididoPor: null,
        decididoEm: null,
        motivo: null,
      },
    ]);
    expect(sugestaoParaAFazenda({ ...linha, situacao: 'aberta' })).toEqual([]);
    expect(sugestaoParaAFazenda({ ...linha, situacao: 'descartada' })).toEqual([]);
  });
});
