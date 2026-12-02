import { describe, expect, it } from 'vitest';
import { instanteDeTeste } from '@central/dominio/testes';
import { criarRelogioEmMemoria } from '../../testes/emMemoria.ts';
import {
  criarLeitorDePadroesEmMemoria,
  criarLeitorDePastagemEmMemoria,
  criarLeitorDeRebanhoEmMemoria,
} from '../../testes/lotacaoEmMemoria.ts';
import {
  CONSULTOR_RESPONSAVEL,
  FAZENDA_EXEMPLO,
  LOTES_DA_FAZENDA_EXEMPLO,
  PADROES_VIGENTES,
  PASTAGEM_DA_FAZENDA_EXEMPLO,
} from '../../testes/fazendaExemplo.ts';
import { criarLeitorDoCadastroDaPastagemEmMemoria } from '../../testes/pastagemEmMemoria.ts';
import { CADASTRO_DA_FAZENDA_EXEMPLO } from '../../testes/pastosDaFazendaExemplo.ts';
import { criarConsultarLotacao } from './consultarLotacao.ts';

describe('D-912 · D-918 · CD-20 · a lotação devolve as faixas e as metas usadas para a tela mostrar a régua', () => {
  it('faixas verde até 100% e amarelo até 110%, metas de 90% dos pastos e 97% dos lotes do padrão vigente', async () => {
    const consultarLotacao = criarConsultarLotacao({
      pastagem: criarLeitorDePastagemEmMemoria({ [FAZENDA_EXEMPLO.id]: PASTAGEM_DA_FAZENDA_EXEMPLO }),
      padroes: criarLeitorDePadroesEmMemoria(PADROES_VIGENTES, {}),
      rebanho: criarLeitorDeRebanhoEmMemoria({ [FAZENDA_EXEMPLO.id]: LOTES_DA_FAZENDA_EXEMPLO }),
      relogio: criarRelogioEmMemoria(instanteDeTeste('2026-08-15T03:30:00Z')),
      cadastro: criarLeitorDoCadastroDaPastagemEmMemoria(CADASTRO_DA_FAZENDA_EXEMPLO),
    });

    const resultado = await consultarLotacao({
      usuario: CONSULTOR_RESPONSAVEL,
      fazenda: FAZENDA_EXEMPLO,
      epoca: 'seca',
    });

    expect(resultado.ok && resultado.valor.parametros).toEqual({
      faixas: { limiteDoVerde: 1, limiteDoAmarelo: 1.1 },
      metas: { pastosDentroDoSuporte: 0.9, lotesAdequados: 0.97 },
    });
  });
});
