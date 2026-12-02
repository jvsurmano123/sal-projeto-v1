import { describe, expect, it } from 'vitest';
import {
  AGORA,
  FAZENDA,
  GERENTE,
  LOTE_COM_CATEGORIA,
  LOTE_IMPORTADO,
  LOTE_JA_REVISADO,
  montarCenarioDoCadastro,
  RESPONSAVEL,
} from '../../testes/cenarioDoCadastro.ts';

const PEDIDO = {
  usuario: RESPONSAVEL,
  fazendaId: FAZENDA,
  loteId: LOTE_IMPORTADO,
  categoria: 'vaca_com_cria',
} as const;

describe('D-906 · D-830 · spec 0004 · corrigirCategoriaDoLote · revisão do lote importado sem categoria', () => {
  it('troca a linha a_revisar pela categoria escolhida e fecha a revisão com revisor e hora', async () => {
    const cenario = montarCenarioDoCadastro();

    const corrigido = await cenario.corrigirCategoriaDoLote(PEDIDO);

    expect(corrigido).toEqual({
      ok: true,
      valor: {
        fazendaId: FAZENDA,
        loteId: LOTE_IMPORTADO,
        categoria: 'vaca_com_cria',
        revisorId: RESPONSAVEL.id,
        revisadaEm: AGORA,
      },
    });
    expect(cenario.cadastro.lote(LOTE_IMPORTADO)).toEqual({
      id: LOTE_IMPORTADO,
      categoria: 'vaca_com_cria',
      revisaoDaImportacao: 'fechada',
    });
  });

  it('lote que já tem categoria não passa pela revisão da importação', async () => {
    const cenario = montarCenarioDoCadastro();

    const corrigido = await cenario.corrigirCategoriaDoLote({ ...PEDIDO, loteId: LOTE_COM_CATEGORIA });

    expect(corrigido).toEqual({
      ok: false,
      erro: { codigo: 'lote_sem_categoria_a_revisar', loteId: LOTE_COM_CATEGORIA, categoria: 'garrote' },
    });
    expect(cenario.cadastro.lote(LOTE_COM_CATEGORIA)?.categoria).toBe('garrote');
  });

  it('a revisão fechada não é corrigida de novo por aqui', async () => {
    const cenario = montarCenarioDoCadastro();
    await cenario.corrigirCategoriaDoLote(PEDIDO);

    const deNovo = await cenario.corrigirCategoriaDoLote({ ...PEDIDO, categoria: 'novilha' });

    expect(deNovo.ok).toBe(false);
    expect(cenario.cadastro.lote(LOTE_IMPORTADO)?.categoria).toBe('vaca_com_cria');
  });

  it('lote a_revisar sem revisão pendente da importação é recusado', async () => {
    const cenario = montarCenarioDoCadastro();

    const corrigido = await cenario.corrigirCategoriaDoLote({ ...PEDIDO, loteId: LOTE_JA_REVISADO });

    expect(corrigido).toEqual({
      ok: false,
      erro: { codigo: 'revisao_de_categoria_nao_pendente', loteId: LOTE_JA_REVISADO, situacao: 'fechada' },
    });
  });

  it('lote inexistente é recusado', async () => {
    const cenario = montarCenarioDoCadastro();

    const corrigido = await cenario.corrigirCategoriaDoLote({ ...PEDIDO, loteId: 'lote-inexistente' });

    expect(corrigido).toEqual({
      ok: false,
      erro: { codigo: 'lote_nao_encontrado', fazendaId: FAZENDA, loteId: 'lote-inexistente' },
    });
  });

  it('D-910: no núcleo o perfil da fazenda não corrige a categoria e a revisão continua pendente', async () => {
    const cenario = montarCenarioDoCadastro();

    const corrigido = await cenario.corrigirCategoriaDoLote({ ...PEDIDO, usuario: GERENTE });

    expect(corrigido).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_perfil', acao: 'corrigir_categoria_do_lote', fazendaId: FAZENDA },
    });
    expect(cenario.cadastro.lote(LOTE_IMPORTADO)).toEqual({
      id: LOTE_IMPORTADO,
      categoria: 'a_revisar',
      revisaoDaImportacao: 'pendente',
    });
  });

  it('sem conexão devolve a falha e a revisão continua pendente', async () => {
    const cenario = montarCenarioDoCadastro();
    cenario.cadastro.falharAoAcessar({ codigo: 'sem_conexao' });

    const corrigido = await cenario.corrigirCategoriaDoLote(PEDIDO);

    expect(corrigido).toEqual({ ok: false, erro: { codigo: 'sem_conexao' } });
    expect(cenario.cadastro.lote(LOTE_IMPORTADO)?.revisaoDaImportacao).toBe('pendente');
  });
});
