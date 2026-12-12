import { describe, expect, it } from 'vitest';
import { falhaDoCodigoDaGestao } from './canalDaGestaoSupabase.ts';

describe('D-951 · o canal distingue a sugestão já decidida', () => {
  it('o código sugestao_ja_decidida da Edge chega à tela como recusa com esse motivo', () => {
    expect(falhaDoCodigoDaGestao('sugestao_ja_decidida')).toEqual({
      codigo: 'recusado',
      motivo: 'sugestao_ja_decidida',
    });
  });
});
