import { describe, expect, it } from 'vitest';
import { aprovacoesDaRegiao } from './aprovacoesERelatorioDaRegiao.ts';
import { basesDasEntregasDaRegiao, type LinhasDaBaseDasEntregas } from './baseDasEntregasDaRegiao.ts';
import type { LinhasDaRegiao } from './regiaoDaGestao.ts';

const CONSULTORA = 'consultora';

const LINHAS_DA_REGIAO: LinhasDaRegiao = {
  eu: 'gestor',
  hoje: '2026-12-10',
  equipe: [{ usuario_id: CONSULTORA, papel: 'consultor', regiao_id: 'r1', ativo: true }],
  usuarios: [{ id: CONSULTORA, nome: 'Consultora Um', ativo: true }],
  regioes: [{ id: 'r1', nome: 'Região Um' }],
  fazendas: [{ id: 'f1', cliente_id: 'c1' }],
  clientes: [{ id: 'c1', nome: 'Cliente Um' }],
  atribuicoes: [],
  contratos: [],
  visitas: [],
  composicoes: [],
  saudes: [],
};

const PEDIDO_DO_PAN = {
  id: 'p1',
  titulo: 'PAN 2027 v3 · Fazenda Um',
  detalhe: 'Ajuste da seca',
  solicitado_em: '2026-12-09T10:00:00Z',
  solicitante_id: CONSULTORA,
  aprovacao_do_documento_id: 'a1',
};

const LINHAS: LinhasDaBaseDasEntregas = {
  aprovacoes: [
    { id: 'a1', documento_versao_id: 'v3' },
    { id: 'a2', documento_versao_id: 'w1' },
  ],
  versoes: [
    { id: 'v3', documento_id: 'd1', numero: 3 },
    { id: 'v2', documento_id: 'd1', numero: 2 },
    { id: 'w1', documento_id: 'd2', numero: 1 },
  ],
  documentos: [
    { id: 'd1', versao_publicada_id: 'v2' },
    { id: 'd2', versao_publicada_id: null },
  ],
};

describe('T-303 · base da entrega pedida pelo documento (D-171, D-724)', () => {
  it('a entrega diz em qual versão publicada se baseia', () => {
    const bases = basesDasEntregasDaRegiao([PEDIDO_DO_PAN], LINHAS);
    expect(bases.get('p1')).toEqual({ baseadoEm: 'v2' });
  });

  it('sem versão publicada, a entrega é a primeira versão do documento', () => {
    const bases = basesDasEntregasDaRegiao([{ id: 'p2', aprovacao_do_documento_id: 'a2' }], LINHAS);
    expect(bases.get('p2')).toEqual({ baseadoEm: 'primeira versão' });
  });

  it('pedido sem documento ligado ou sem linha lida não ganha base inventada', () => {
    const bases = basesDasEntregasDaRegiao(
      [
        { id: 'p3', aprovacao_do_documento_id: null },
        { id: 'p4', aprovacao_do_documento_id: 'sem-linha' },
      ],
      LINHAS,
    );
    expect(bases.size).toBe(0);
  });

  it('a fila da T-303 mostra o pedido do documento com a versão real e quem pediu', () => {
    const bases = basesDasEntregasDaRegiao([PEDIDO_DO_PAN], LINHAS);
    const tela = aprovacoesDaRegiao(
      LINHAS_DA_REGIAO,
      { pedidos: [PEDIDO_DO_PAN], bases },
      { despesas: [], partes: [], visitas: [], fazendas: [], fotos: [] },
    );
    expect(tela.entregas).toEqual([
      expect.objectContaining({
        id: 'p1',
        titulo: 'PAN 2027 v3 · Fazenda Um',
        detalhe: 'Consultora Um · enviado 09/12 · Ajuste da seca',
        quando: 'ontem',
        baseadoEm: 'v2',
        celulasAlteradas: null,
        nucleoPrevistoEmToneladas: null,
        foraDaTolerancia: null,
      }),
    ]);
  });
});
