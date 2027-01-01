import type { FatoDoCampo } from '@central/dominio';
import { HOJE_NO_CAMPO, IDS_DO_CAMPO as I, lancamentoDeTeste, pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { describe, expect, it } from 'vitest';
import { criarCofreDoCampoEmMemoria } from '../../testes/index.ts';
import type { ItemDaFila } from './portas.ts';
import { criarTentarDeNovoNoCampo } from './tentarDeNovoNoCampo.ts';

type Ajustes = {
  readonly situacao?: ItemDaFila['situacao'];
  readonly cochoId?: string;
  readonly diaFato?: string;
  readonly corrigeLancamentoId?: string;
};

function distribuicao(ajustes: Ajustes): FatoDoCampo {
  const { cochoId = I.cochoBuriti, corrigeLancamentoId } = ajustes;
  return {
    tipo: 'distribuicao',
    payload: {
      cochoId,
      loteId: I.loteGarrotes,
      suplementoId: I.mineral,
      sacos: 2,
      instrucaoSacos: 1,
      modo: 'hoje',
      detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
      ...(corrigeLancamentoId === undefined ? {} : { corrigeLancamentoId }),
    },
  };
}

function item(id: string, ajustes: Ajustes = {}) {
  const { situacao = 'aguardando_envio', diaFato = HOJE_NO_CAMPO } = ajustes;
  return {
    fazendaId: I.fazenda,
    autorId: 'eu',
    hoje: HOJE_NO_CAMPO,
    decisao: 'pode' as const,
    situacao,
    erro: null,
    enviadoEm: null,
    lancamento: lancamentoDeTeste(distribuicao(ajustes), { id, diaFato }),
  };
}

async function montar(outro: Ajustes | null, recusado: Ajustes = {}) {
  const cofre = criarCofreDoCampoEmMemoria();
  await cofre.enfileirar(item('recusado', { ...recusado, situacao: 'recusado' }));
  if (outro !== null) await cofre.enfileirar(item('outro', outro));
  const tentar = criarTentarDeNovoNoCampo({ cofre });
  const situacao = async () =>
    (await cofre.lerFila(I.fazenda)).find(({ lancamento }) => lancamento.id === 'recusado')?.situacao;
  return { cofre, situacao, tentar, comando: { fazendaId: I.fazenda, id: 'recusado', autorId: 'eu' } };
}

const JA_LANCADO = { ok: false, erro: { codigo: 'cocho_ja_lancado_no_aparelho' } };

describe('SAA-263 · tentar de novo com outra distribuição no mesmo cocho e dia', () => {
  it.each(['aguardando_envio', 'aceito', 'em_revisao', 'aguardando_aprovacao'] as const)(
    'com a outra em %s, pede confirmação e não muda nada',
    async (situacaoDaOutra) => {
      const { tentar, comando, situacao } = await montar({ situacao: situacaoDaOutra });
      expect(await tentar(comando)).toEqual(JA_LANCADO);
      expect(await situacao()).toBe('recusado');
    },
  );

  it('confirmada, a segunda volta para a fila', async () => {
    const { tentar, comando, situacao } = await montar({});
    expect((await tentar({ ...comando, segundaDistribuicao: 'confirmada' })).ok).toBe(true);
    expect(await situacao()).toBe('aguardando_envio');
  });

  it('a que já veio aceita no pacote também conta', async () => {
    const { cofre, tentar, comando, situacao } = await montar(null);
    const { tipo, payload } = distribuicao({});
    const aceita = {
      id: 'do-pacote',
      tipo,
      diaFato: HOJE_NO_CAMPO,
      registradoEm: '2026-12-03T11:00:00.000Z',
      autorId: 'outra-pessoa',
      situacao: 'aceito' as const,
      payload: { ...payload },
    };
    await cofre.guardarPacote(pacoteDoCampoDeTeste({ eventos: [aceita] }));
    expect(await tentar(comando)).toEqual(JA_LANCADO);
    expect(await situacao()).toBe('recusado');
  });

  it.each<[string, Ajustes | null, Ajustes]>([
    ['sem outra distribuição', null, {}],
    ['a outra é de outro cocho', { cochoId: 'outro-cocho' }, {}],
    ['a outra é de outro dia', { diaFato: '2026-12-02' }, {}],
    ['a outra também foi recusada', { situacao: 'recusado' }, {}],
    ['a outra foi anulada', { situacao: 'anulado' }, {}],
    ['a recusada só corrige a outra', {}, { corrigeLancamentoId: 'outro' }],
  ])('não pergunta quando %s', async (_, outro, recusado) => {
    const { tentar, comando, situacao } = await montar(outro, recusado);
    expect((await tentar(comando)).ok).toBe(true);
    expect(await situacao()).toBe('aguardando_envio');
  });
});
