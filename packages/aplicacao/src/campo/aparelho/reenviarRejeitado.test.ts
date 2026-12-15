import { describe, expect, it } from 'vitest';
import type { FatoDoCampo } from '@central/dominio';
import { HOJE_NO_CAMPO, IDS_DO_CAMPO as I, pacoteDoCampoDeTeste, usuarioDoCampo } from '@central/dominio/testes';
import { AGORA_NO_CAMPO, criarCofreDoCampoEmMemoria, criarRelogioEmMemoria } from '../../testes/index.ts';
import { criarCorrigirNoCampo } from './corrigirNoCampo.ts';
import { criarLancarNoCampo } from './lancarNoCampo.ts';

function transferencia(cabecas: number): FatoDoCampo {
  return {
    tipo: 'transferencia',
    payload: {
      loteId: I.loteGarrotes,
      destinos: [
        {
          pastoId: I.pastoSul,
          juntarComLoteId: null,
          novoNome: 'Garrotes do Sul',
          linhas: [{ composicaoId: I.linhaGarrotes, cabecas }],
        },
      ],
    },
  };
}

const usuario = usuarioDoCampo('capataz');
const REJEITADO = '01900000-0000-7000-9000-0000000000a1';
const NOVO = '01900000-0000-7000-9000-0000000000b2';

async function montarComRejeitado() {
  const cofre = criarCofreDoCampoEmMemoria();
  await cofre.guardarPacote(pacoteDoCampoDeTeste());
  const relogio = criarRelogioEmMemoria(AGORA_NO_CAMPO);
  const fila = [REJEITADO, NOVO];
  const ids = { gerar: () => fila.shift() ?? 'sem-id' };
  const lancado = await criarLancarNoCampo({ cofre, relogio, ids })({
    usuario,
    fazendaId: I.fazenda,
    diaFato: HOJE_NO_CAMPO,
    fato: transferencia(100),
  });
  if (!lancado.ok) throw new Error(lancado.erro.codigo);
  await cofre.marcar([{ id: REJEITADO, situacao: 'rejeitado', erro: null, enviadoEm: 'x' }]);
  return { cofre, corrigir: criarCorrigirNoCampo({ cofre, relogio, ids }) };
}

describe('C4 · D-967 · corrigir e reenviar o que o aprovador rejeitou', () => {
  it('gera um lançamento novo ligado ao rejeitado e tira o rejeitado das pendências', async () => {
    const { cofre, corrigir } = await montarComRejeitado();
    const resultado = await corrigir({ usuario, fazendaId: I.fazenda, id: REJEITADO, fato: transferencia(98) });
    expect(resultado).toEqual({ ok: true, valor: null });
    const fila = await cofre.lerFila(I.fazenda);
    expect(fila.map(({ lancamento }) => lancamento.id)).toEqual([NOVO]);
    expect(fila[0]?.situacao).toBe('aguardando_envio');
    expect(fila[0]?.lancamento).toMatchObject({
      corrigeEventoId: REJEITADO,
      diaFato: HOJE_NO_CAMPO,
      tipo: 'transferencia',
    });
    expect(fila[0]?.lancamento.payload).toMatchObject({ destinos: [{ linhas: [{ cabecas: 98 }] }] });
  });

  it('o reenvio de outra pessoa ou de outro tipo é recusado e o rejeitado fica', async () => {
    const { cofre, corrigir } = await montarComRejeitado();
    const outro = { ...usuarioDoCampo('capataz'), id: '00000000-0000-4000-8018-000000000055' };
    expect(
      await corrigir({ usuario: outro, fazendaId: I.fazenda, id: REJEITADO, fato: transferencia(98) }),
    ).toMatchObject({
      erro: { codigo: 'de_outra_pessoa' },
    });
    const morte: FatoDoCampo = {
      tipo: 'morte',
      payload: {
        loteId: I.loteGarrotes,
        composicaoId: I.linhaGarrotes,
        cabecas: 1,
        causaId: I.raiva,
        descricao: null,
        observacao: null,
      },
    };
    expect(await corrigir({ usuario, fazendaId: I.fazenda, id: REJEITADO, fato: morte })).toMatchObject({
      erro: { codigo: 'tipo_diferente' },
    });
    expect((await cofre.lerFila(I.fazenda)).map(({ situacao }) => situacao)).toEqual(['rejeitado']);
  });
});
