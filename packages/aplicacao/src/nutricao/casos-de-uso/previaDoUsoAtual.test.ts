import { describe, expect, it } from 'vitest';
import { gramasPorCabecaDiaDeTeste } from '@central/dominio/testes';
import { FAZENDA, montarCenarioDoPan, RESPONSAVEL, VAQUEIRO } from '../../testes/cenarioDoPan.ts';

const PEDIDO = { usuario: RESPONSAVEL, fazendaId: FAZENDA } as const;

describe('D-300 · spec 0006 (P-02) · prévia do que o app usa hoje', () => {
  it('mostra por categoria as cabeças, os lotes, o suplemento em uso e o que entra no PAN', async () => {
    const cenario = montarCenarioDoPan();

    const previa = await cenario.previaDoUsoAtual(PEDIDO);

    expect(previa).toEqual({
      ok: true,
      valor: [
        {
          categoria: 'garrote',
          cabecas: 250,
          lotes: 2,
          emUso: [{ suplemento: 'mineral-m', cabecas: 250 }],
          noPan: { tipo: 'suplemento', suplemento: 'mineral-m', consumo: gramasPorCabecaDiaDeTeste(100) },
        },
        {
          categoria: 'vaca_com_cria',
          cabecas: 180,
          lotes: 1,
          emUso: [{ suplemento: 'mineral-m', cabecas: 180 }],
          noPan: { tipo: 'suplemento', suplemento: 'mineral-m', consumo: gramasPorCabecaDiaDeTeste(100) },
        },
        { categoria: 'bezerro_mamando', cabecas: 150, lotes: 1, emUso: [], noPan: { tipo: 'sem_suplemento' } },
      ],
    });
  });

  it('D-714: quem não pode editar o PAN não vê a prévia', async () => {
    const cenario = montarCenarioDoPan();

    const previa = await cenario.previaDoUsoAtual({ ...PEDIDO, usuario: VAQUEIRO });

    expect(previa.ok).toBe(false);
  });

  it('sem sinal: devolve a falha de conexão', async () => {
    const cenario = montarCenarioDoPan();
    cenario.rebanho.falharAoLer({ codigo: 'sem_conexao' });

    expect(await cenario.previaDoUsoAtual(PEDIDO)).toEqual({ ok: false, erro: { codigo: 'sem_conexao' } });
  });
});
