import { describe, expect, it } from 'vitest';
import { falha, paraInstante, sucesso, type FatoDoCampo } from '@central/dominio';
import { IDS_DO_CAMPO as I, lancamentoDeTeste, pacoteDoCampoDeTeste, usuarioDoCampo } from '@central/dominio/testes';
import {
  AGORA_NO_CAMPO,
  criarAutoresDoCampoEmMemoria,
  criarGeradorDeIdEmMemoria,
  criarLancamentosEmMemoria,
  criarRelogioEmMemoria,
} from '../../testes/index.ts';
import { criarRegistrarLancamento, criarRegistrarLancamentos } from './registrarLancamento.ts';

const usuario = usuarioDoCampo('admin');

function distribuicao(sacos = 1): FatoDoCampo {
  return {
    tipo: 'distribuicao',
    payload: {
      cochoId: I.cochoBuriti,
      loteId: I.loteGarrotes,
      suplementoId: I.mineral,
      sacos,
      instrucaoSacos: 1,
      modo: 'hoje',
      detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
    },
  };
}

function montar(
  agora = AGORA_NO_CAMPO,
  lancamentos = criarLancamentosEmMemoria(pacoteDoCampoDeTeste({ versoes: {} })),
) {
  const dependencias = {
    lancamentos,
    autores: criarAutoresDoCampoEmMemoria({}),
    relogio: criarRelogioEmMemoria(agora),
    ids: criarGeradorDeIdEmMemoria('01900000-0000-7000-9000'),
  };
  return { dependencias, lancamentos };
}

describe('SAA-263 · placar 1 · um lançamento com defeito não derruba o lote no servidor', () => {
  it('os outros são gravados e só o defeituoso volta como falha do servidor', async () => {
    const { dependencias, lancamentos } = montar();
    const [antes, defeituoso, depois] = [1, 1, 1].map((sacos) => lancamentoDeTeste(distribuicao(sacos)));
    if (antes === undefined || defeituoso === undefined || depois === undefined) throw new Error('sem lançamentos');
    const defeitos: unknown[] = [];
    const registrar = criarRegistrarLancamentos({
      ...dependencias,
      lancamentos: {
        ...lancamentos,
        gravar: (gravacao) => {
          if (gravacao.lancamento.id === defeituoso.id) throw new TypeError('defeito de teste');
          return lancamentos.gravar(gravacao);
        },
      },
    });
    const resultados = await registrar({
      usuario,
      aparelhoId: 'celular',
      lancamentos: [antes, defeituoso, depois],
      aoFalhar: (erro) => defeitos.push(erro),
    });
    expect(resultados.map((resultado) => (resultado.ok ? resultado.valor.situacao : resultado.erro.codigo))).toEqual([
      'aceito',
      'falha_no_servidor',
      'aceito',
    ]);
    expect(lancamentos.gravados()).toHaveLength(2);
    expect(defeitos).toHaveLength(1);
  });

  it('a correção no mesmo lote espera o lançamento que o servidor não conseguiu gravar', async () => {
    const { dependencias, lancamentos } = montar();
    const defeituoso = lancamentoDeTeste(distribuicao());
    const fato = distribuicao(2);
    if (fato.tipo !== 'distribuicao') throw new Error('tipo');
    const correcao = lancamentoDeTeste({
      ...fato,
      payload: { ...fato.payload, corrigeLancamentoId: defeituoso.id },
    });
    const registrar = criarRegistrarLancamentos({
      ...dependencias,
      lancamentos: { ...lancamentos, gravar: () => Promise.resolve(falha({ codigo: 'falha_no_servidor' })) },
    });
    const enviados = { usuario, aparelhoId: 'celular', lancamentos: [defeituoso, correcao] };
    expect(await registrar(enviados)).toEqual([
      falha({ codigo: 'falha_no_servidor' }),
      falha({ codigo: 'falha_no_servidor' }),
    ]);
    const depois = await criarRegistrarLancamentos(dependencias)(enviados);
    expect(depois.map((resultado) => resultado.ok && resultado.valor.situacao)).toEqual(['aceito', 'aceito']);
  });
});

describe('SAA-263 · placar 7 · reenvio do que já foi gravado, depois da janela de 62 dias', () => {
  const DEPOIS_DE_70_DIAS = paraInstante(AGORA_NO_CAMPO + 70 * 86_400_000);

  async function gravarESairDaJanela() {
    const primeira = montar();
    const lancamento = lancamentoDeTeste(distribuicao());
    const comando = { usuario, aparelhoId: 'celular', lancamento };
    expect(await criarRegistrarLancamento(primeira.dependencias)(comando)).toMatchObject({ ok: true });
    const { lancamentos } = primeira;
    const semHistorico = {
      ...lancamentos,
      lerPacote: async (fazendaId: string) => {
        const lido = await lancamentos.lerPacote(fazendaId);
        return lido.ok && lido.valor !== null ? { ...lido, valor: { ...lido.valor, eventos: [] } } : lido;
      },
    };
    const { dependencias } = montar(DEPOIS_DE_70_DIAS);
    return {
      comando,
      lancamentos,
      registrar: criarRegistrarLancamento({ ...dependencias, lancamentos: semHistorico }),
    };
  }

  it('responde aceito e já gravado, mesmo que a pessoa tenha perdido a permissão', async () => {
    const { comando, lancamentos, registrar } = await gravarESairDaJanela();
    const semPermissao = { ...comando, usuario: usuarioDoCampo('leitura') };
    expect(await registrar(semPermissao)).toEqual({ ok: true, valor: { situacao: 'aceito', repeticao: 'ja_gravado' } });
    expect(lancamentos.gravados()).toHaveLength(1);
  });

  it('sem conseguir conferir se já foi gravado, não recusa: pede para tentar depois', async () => {
    const { comando, lancamentos } = await gravarESairDaJanela();
    const { dependencias } = montar(DEPOIS_DE_70_DIAS);
    const semLeitura = {
      ...lancamentos,
      lerPacote: () => Promise.resolve(sucesso(pacoteDoCampoDeTeste({ versoes: {} }))),
      lerParaDecidir: () => Promise.resolve(falha({ codigo: 'falha_no_servidor' as const })),
    };
    const registrar = criarRegistrarLancamento({ ...dependencias, lancamentos: semLeitura });
    const semPermissao = { ...comando, usuario: usuarioDoCampo('leitura') };
    expect(await registrar(semPermissao)).toEqual(falha({ codigo: 'falha_no_servidor' }));
  });

  it('o que nunca foi gravado continua recusado', async () => {
    const { registrar } = await gravarESairDaJanela();
    const nunca = lancamentoDeTeste({ ...distribuicao(500) }, { diaFato: '2026-09-01' });
    expect(await registrar({ usuario, aparelhoId: 'celular', lancamento: nunca })).toMatchObject({ ok: false });
  });
});
