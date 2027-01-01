import { describe, expect, it } from 'vitest';
import { falha, sucesso, type FatoDoCampo, type LancamentoDoCampo } from '@central/dominio';
import { HOJE_NO_CAMPO, IDS_DO_CAMPO as I, pacoteDoCampoDeTeste, usuarioDoCampo } from '@central/dominio/testes';
import {
  AGORA_NO_CAMPO,
  criarAutoresDoCampoEmMemoria,
  criarGeradorDeIdEmMemoria,
  criarLancamentosEmMemoria,
  criarRelogioEmMemoria,
} from '../../testes/index.ts';
import type { ResultadoDoEnvio, ServidorDoCampo } from '../aparelho/portas.ts';
import { criarRegistrarLancamento } from '../servidor/registrarLancamento.ts';
import { criarLancarEstoqueDoEscritorio, criarLerEstoqueDoEscritorio } from './lancarEstoqueDoEscritorio.ts';

const ENTRADA: FatoDoCampo = {
  tipo: 'estoque_entrada',
  payload: { insumoId: I.nucleo, embalagemId: I.saco25, embalagens: 4, observacao: 'NF 123' },
};

const CONTAGEM: FatoDoCampo = {
  tipo: 'estoque_ajuste',
  payload: { insumoId: I.nucleo, quilosContados: 180, saldoNaContagem: 200, motivo: 'contagem do depósito' },
};

const SEGREDO_HASH = 'a'.repeat(64);
const APARELHO = 'escritorio-a';

type Rede = 'ligada' | 'caida';

function montar(perfil: 'gerente' | 'admin') {
  const usuario = usuarioDoCampo(perfil);
  const lancamentos = criarLancamentosEmMemoria(pacoteDoCampoDeTeste({ versoes: {} }));
  const relogio = criarRelogioEmMemoria(AGORA_NO_CAMPO);
  const autores = criarAutoresDoCampoEmMemoria({}, [
    {
      aparelhoId: APARELHO,
      usuarioId: usuario.id,
      fazendaId: I.fazenda,
      registradoEm: '2026-12-03T10:00:00.000Z',
      segredoHash: SEGREDO_HASH,
    },
  ]);
  const registrar = criarRegistrarLancamento({
    lancamentos,
    autores,
    relogio,
    ids: criarGeradorDeIdEmMemoria('01900000-0000-7000-9000'),
  });
  const enviados: LancamentoDoCampo[] = [];
  let rede: Rede = 'ligada';
  const servidor: ServidorDoCampo = {
    lerPacote: () =>
      Promise.resolve(
        rede === 'ligada' ? sucesso(lancamentos.pacoteAtual()) : falha({ codigo: 'sem_conexao' as const }),
      ),
    registrar: async (_, lote) => {
      const resultados: ResultadoDoEnvio[] = [];
      for (const lancamento of lote) {
        enviados.push(lancamento);
        const gravado = await registrar({ usuario, aparelhoId: APARELHO, segredoHash: SEGREDO_HASH, lancamento });
        resultados.push(
          gravado.ok
            ? { id: lancamento.id, situacao: gravado.valor.situacao, erro: null }
            : { id: lancamento.id, situacao: 'recusado', erro: { codigo: gravado.erro.codigo, campo: null } },
        );
      }
      return sucesso(resultados);
    },
    decidir: () => Promise.resolve(falha({ codigo: 'sem_conexao' as const })),
    lerSituacoes: () => Promise.resolve(sucesso([])),
    fichaDaBatida: () => Promise.resolve(falha({ codigo: 'sem_conexao' as const })),
  };
  let proximo = 0;
  const ids = {
    gerar: () => {
      proximo += 1;
      return `01900000-0000-7000-8000-00000000${String(proximo).padStart(4, '0')}`;
    },
  };
  return {
    usuario,
    enviados,
    lancamentos,
    lancar: (fato: FatoDoCampo) =>
      criarLancarEstoqueDoEscritorio({ servidor, relogio, ids })({ fazendaId: I.fazenda, fato, usuarioId: usuario.id }),
    ler: () => criarLerEstoqueDoEscritorio({ servidor })(I.fazenda),
    trocarRede: (nova: Rede) => {
      rede = nova;
    },
  };
}

describe('E5.2 · T-250 · o escritório lança o estoque pela mesma cadeia do campo (D-111, D-971)', () => {
  it('a entrada vai pelo servidor do campo com o dia da fazenda, o autor e as versões conhecidas, e fica gravada', async () => {
    const escritorio = montar('gerente');
    const lancado = await escritorio.lancar(ENTRADA);
    expect(lancado).toEqual({ ok: true, valor: { id: '01900000-0000-7000-8000-000000000001', situacao: 'gravado' } });
    expect(escritorio.enviados).toHaveLength(1);
    expect(escritorio.enviados[0]).toMatchObject({
      id: '01900000-0000-7000-8000-000000000001',
      fazendaId: I.fazenda,
      diaFato: HOJE_NO_CAMPO,
      registradoEm: new Date(AGORA_NO_CAMPO).toISOString(),
      autorId: escritorio.usuario.id,
      payloadVersao: 3,
      tipo: 'estoque_entrada',
      payload: ENTRADA.payload,
    });
    expect(escritorio.lancamentos.gravados()).toHaveLength(1);
  });

  it('a contagem com diferença do gerente fica aguardando aprovação e não muda o saldo antes', async () => {
    const escritorio = montar('gerente');
    expect(await escritorio.lancar(CONTAGEM)).toEqual({
      ok: true,
      valor: { id: '01900000-0000-7000-8000-000000000001', situacao: 'aguardando_aprovacao' },
    });
    const lido = await escritorio.ler();
    expect(lido.ok && lido.valor.insumos.find(({ id }) => id === I.nucleo)?.quilos).toBe(200);
  });

  it('lê os insumos e as embalagens da fazenda pelo pacote do servidor', async () => {
    const lido = await montar('admin').ler();
    expect(lido.ok && lido.valor.insumos.map(({ id }) => id)).toEqual([I.nucleo, I.sal, I.vermifugo]);
    expect(lido.ok && lido.valor.embalagens.map(({ id }) => id)).toEqual([I.saco25]);
  });

  it('sem conexão não monta nem envia nada', async () => {
    const escritorio = montar('admin');
    escritorio.trocarRede('caida');
    expect(await escritorio.lancar(ENTRADA)).toEqual({ ok: false, erro: { codigo: 'sem_conexao' } });
    expect(escritorio.enviados).toEqual([]);
  });

  it('o que o servidor recusa volta como falha com o código e o campo do servidor', async () => {
    const servidor: ServidorDoCampo = {
      lerPacote: () => Promise.resolve(sucesso(pacoteDoCampoDeTeste())),
      registrar: (_, lote) =>
        Promise.resolve(
          sucesso(
            lote.map(({ id }) => ({
              id,
              situacao: 'recusado' as const,
              erro: { codigo: 'acao_fora_do_perfil', campo: null },
            })),
          ),
        ),
      decidir: () => Promise.resolve(falha({ codigo: 'sem_conexao' as const })),
      lerSituacoes: () => Promise.resolve(sucesso([])),
      fichaDaBatida: () => Promise.resolve(falha({ codigo: 'sem_conexao' as const })),
    };
    const lancar = criarLancarEstoqueDoEscritorio({
      servidor,
      relogio: criarRelogioEmMemoria(AGORA_NO_CAMPO),
      ids: criarGeradorDeIdEmMemoria('lancamento'),
    });
    expect(await lancar({ fazendaId: I.fazenda, fato: ENTRADA, usuarioId: I.usuario })).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_perfil', campo: null },
    });
  });
});
