import { falha, sucesso } from '@central/dominio';
import { describe, expect, it } from 'vitest';
import { PADROES_VIGENTES } from '../testes/fazendaExemplo.ts';
import { baseDoPbcDaRpc, type BaseDoPbc } from './auxiliaresDoPbc.ts';
import { criarLerLeituraDoPbc, type FonteDoPbc } from './lerLeituraDoPbc.ts';
import { pbcDaFazenda } from './pbcDaFazenda.ts';

const RPC = {
  fazenda: { nome: 'Fazenda Serra', cliente_id: 'cliente', cliente: { nome: 'Agro' } },
  consultora: 'Consultora',
  categorias: [],
  versaoDoPan: null,
  distribuicoes: [],
  rebanhoEventos: [],
  acoes: [{ prazo: '2026-12-01', situacao: 'feita' }],
  alertas: [{ gravidade: 'critico', situacao: 'aberto' }],
  entregas: [],
  aparelhos: [],
  reais: false,
};

type TratosDoMesNaFonte = { readonly planejada: number; readonly executada: number } | null;

function fonte(
  base: ReturnType<FonteDoPbc['lerBase']>,
  janelas: string[] = [],
  tratosDoMes: TratosDoMesNaFonte = { planejada: 100, executada: 50 },
): FonteDoPbc {
  return {
    lerBase: () => base,
    lerPastagem: () =>
      Promise.resolve(
        sucesso({
          hojeIso: '2026-12-10',
          padroes: PADROES_VIGENTES,
          pastos: [],
          lotes: [],
          avaliacoes: [],
          vedacoes: [],
        }),
      ),
    lerComplementos: () =>
      Promise.resolve(
        sucesso({
          itensDoPan: [],
          rebanhoPlanejado: [],
          suplementosDoPan: [],
          custos: [],
          chuvas: [],
          tratosDoMes,
          metas: [],
        }),
      ),
    lerNotasEImplantacao: () => Promise.resolve(sucesso({ notas: [], implantadaEm: '2025-03-01' })),
    consultarJanelaDaLinhaDeBase: () => (inicio, fim) => {
      janelas.push(`${inicio}..${fim}`);
      return Promise.resolve(sucesso([]));
    },
  };
}

function baseLida(): BaseDoPbc {
  const base = baseDoPbcDaRpc(RPC, '2026-12-10');
  if (base === undefined) throw new Error('base inválida');
  return base;
}

describe('D-160 · a leitura do PBC é a mesma na tela e no servidor (montagem na aplicação)', () => {
  it('monta a leitura com a base, a pastagem, os complementos e a linha de base da fonte', async () => {
    const janelas: string[] = [];
    const lida = await criarLerLeituraDoPbc(fonte(Promise.resolve(sucesso(baseLida())), janelas))('fazenda');
    expect(lida.ok).toBe(true);
    if (!lida.ok) return;
    expect(lida.valor.alertasCriticos).toBe(1);
    expect(lida.valor.indice).toEqual([
      { rotulo: 'tratos', percentual: 50 },
      { rotulo: 'ações', percentual: 100 },
    ]);
    expect(janelas).toEqual(['2025-03-01..2025-05-31']);
    expect(pbcDaFazenda(lida.valor).indiceDeExecucao.valor).toBe(75);
  });

  it('D-043 · tratos sem base ficam fora do índice, em vez de entrar como 0 ha planejado e executado', async () => {
    const lida = await criarLerLeituraDoPbc(fonte(Promise.resolve(sucesso(baseLida())), [], null))('fazenda');
    expect(lida.ok).toBe(true);
    if (!lida.ok) return;
    expect(lida.valor.indice).toEqual([{ rotulo: 'ações', percentual: 100 }]);
    expect(pbcDaFazenda(lida.valor).indiceDeExecucao.composicao).not.toContain('tratos');
  });

  it('D-1009 · sem acesso ao PBC a fonte diz isso e a leitura não inventa nada', async () => {
    const lida = await criarLerLeituraDoPbc(fonte(Promise.resolve(falha({ codigo: 'sem_acesso_ao_pbc' }))))('fazenda');
    expect(lida).toEqual({ ok: false, erro: { codigo: 'sem_acesso_ao_pbc' } });
  });

  it('a base da RPC sem os campos esperados é recusada', () => {
    expect(baseDoPbcDaRpc({ fazenda: {} }, '2026-12-10')).toBeUndefined();
    expect(baseLida()).toMatchObject({ ano: 2026, mes: 12, inicio90: '2026-09-11' });
  });
});
