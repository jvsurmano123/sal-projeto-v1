import { describe, expect, it } from 'vitest';
import type { FatoDoCampo } from '@central/dominio';
import { HOJE_NO_CAMPO, IDS_DO_CAMPO as I, pacoteDoCampoDeTeste, usuarioDoCampo } from '@central/dominio/testes';
import { AGORA_NO_CAMPO, criarCofreDoCampoEmMemoria, criarRelogioEmMemoria } from '../../testes/index.ts';
import { criarCorrigirNoCampo } from './corrigirNoCampo.ts';
import { criarLancarNoCampo } from './lancarNoCampo.ts';

function distribuicao(sacos: number): FatoDoCampo {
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

const usuario = usuarioDoCampo('capataz');

async function montarComRecusado() {
  const cofre = criarCofreDoCampoEmMemoria();
  await cofre.guardarPacote(pacoteDoCampoDeTeste());
  const relogio = criarRelogioEmMemoria(AGORA_NO_CAMPO);
  const ids = { gerar: () => '01900000-0000-7000-9000-000000000001' };
  const lancado = await criarLancarNoCampo({ cofre, relogio, ids })({
    usuario,
    fazendaId: I.fazenda,
    diaFato: HOJE_NO_CAMPO,
    fato: distribuicao(2),
  });
  if (!lancado.ok) throw new Error(lancado.erro.codigo);
  const id = lancado.valor.id;
  await cofre.marcar([
    { id, situacao: 'recusado', erro: { codigo: 'produto_pronto_insuficiente', campo: null }, enviadoEm: 'x' },
  ]);
  return { cofre, id, corrigir: criarCorrigirNoCampo({ cofre, relogio, ids }) };
}

describe('T-592 · corrigir o lançamento que o servidor recusou', () => {
  it('troca o fato, mantém o id e o registradoEm e volta para a fila sem o erro', async () => {
    const { cofre, id, corrigir } = await montarComRecusado();
    const antes = (await cofre.lerFila(I.fazenda))[0];
    const resultado = await corrigir({ usuario, fazendaId: I.fazenda, id, fato: distribuicao(1) });
    expect(resultado.ok).toBe(true);
    const [depois] = await cofre.lerFila(I.fazenda);
    expect(depois?.lancamento.id).toBe(id);
    expect(depois?.lancamento.registradoEm).toBe(antes?.lancamento.registradoEm);
    expect(depois?.lancamento.payload).toMatchObject({ sacos: 1 });
    expect([depois?.situacao, depois?.erro, depois?.enviadoEm]).toEqual(['aguardando_envio', null, null]);
  });

  it('a correção passa pelas mesmas regras do lançamento e não muda nada se for inválida', async () => {
    const { cofre, id, corrigir } = await montarComRecusado();
    const resultado = await corrigir({ usuario, fazendaId: I.fazenda, id, fato: distribuicao(-1) });
    expect(resultado).toMatchObject({ ok: false, erro: { codigo: 'sacos_invalidos' } });
    expect((await cofre.lerFila(I.fazenda))[0]?.situacao).toBe('recusado');
  });

  it('não troca o tipo, não mexe no que é de outra pessoa nem no que não foi recusado', async () => {
    const { cofre, id, corrigir } = await montarComRecusado();
    const chuva: FatoDoCampo = { tipo: 'chuva', payload: { retiroId: I.retiroNorte, leituras: [] } };
    expect(await corrigir({ usuario, fazendaId: I.fazenda, id, fato: chuva })).toMatchObject({
      erro: { codigo: 'tipo_diferente' },
    });
    expect(
      await corrigir({ usuario: { ...usuario, id: 'outra-pessoa' }, fazendaId: I.fazenda, id, fato: distribuicao(1) }),
    ).toMatchObject({ erro: { codigo: 'de_outra_pessoa' } });
    await cofre.reabrir(id);
    expect(await corrigir({ usuario, fazendaId: I.fazenda, id, fato: distribuicao(1) })).toMatchObject({
      erro: { codigo: 'so_o_que_foi_recusado' },
    });
  });
});

describe('SAA-263 · corrigir com outra distribuição no mesmo cocho e dia', () => {
  async function comOutra(situacao: 'recusado' | 'rejeitado') {
    const montado = await montarComRecusado();
    const { cofre, id } = montado;
    await cofre.marcar([{ id, situacao, erro: null, enviadoEm: null }]);
    const outra = await criarLancarNoCampo({
      cofre,
      relogio: criarRelogioEmMemoria(AGORA_NO_CAMPO),
      ids: { gerar: () => '01900000-0000-7000-9000-000000000002' },
    })({ usuario, fazendaId: I.fazenda, diaFato: HOJE_NO_CAMPO, fato: distribuicao(1) });
    if (!outra.ok) throw new Error(outra.erro.codigo);
    const comando = { usuario, fazendaId: I.fazenda, id, fato: distribuicao(1) };
    return { ...montado, comando, outra: outra.valor.id };
  }

  it.each(['recusado', 'rejeitado'] as const)('o %s pede confirmação e não muda nada', async (situacao) => {
    const { cofre, corrigir, comando } = await comOutra(situacao);
    expect(await corrigir(comando)).toEqual({ ok: false, erro: { codigo: 'cocho_ja_lancado_no_aparelho' } });
    expect((await cofre.lerFila(I.fazenda)).map((item) => item.situacao)).toEqual([situacao, 'aguardando_envio']);
  });

  it('confirmada, a correção vai para a fila', async () => {
    const { cofre, corrigir, comando } = await comOutra('recusado');
    expect((await corrigir({ ...comando, segundaDistribuicao: 'confirmada' })).ok).toBe(true);
    expect((await cofre.lerFila(I.fazenda)).every((item) => item.situacao === 'aguardando_envio')).toBe(true);
  });

  it('a que o servidor já aceitou também conta, dentro ou fora do pacote', async () => {
    const { cofre, corrigir, comando, outra } = await comOutra('recusado');
    await cofre.marcar([{ id: outra, situacao: 'aceito', erro: null, enviadoEm: '2026-12-03T23:00:00.000Z' }]);
    expect(await corrigir(comando)).toMatchObject({ erro: { codigo: 'cocho_ja_lancado_no_aparelho' } });
  });
});
