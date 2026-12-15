import { describe, expect, it } from 'vitest';
import type { FatoDoCampo, LancamentoDoCampo, UsuarioParaAutorizar } from '@central/dominio';
import { IDS_DO_CAMPO as I, lancamentoDeTeste, pacoteDoCampoDeTeste, usuarioDoCampo } from '@central/dominio/testes';
import {
  AGORA_NO_CAMPO,
  criarAutoresDoCampoEmMemoria,
  criarGeradorDeIdEmMemoria,
  criarLancamentosEmMemoria,
  criarRelogioEmMemoria,
} from '../../testes/index.ts';
import { criarDecidirLancamento } from './decidirLancamento.ts';
import { criarRegistrarLancamento } from './registrarLancamento.ts';

const GERENTE: UsuarioParaAutorizar = { ...usuarioDoCampo('gerente'), id: '00000000-0000-4000-8018-000000000099' };
const ADMIN: UsuarioParaAutorizar = { ...usuarioDoCampo('admin'), id: '00000000-0000-4000-8018-000000000098' };
const CAPATAZ = usuarioDoCampo('capataz');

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

const COMPRA: FatoDoCampo = {
  tipo: 'compra',
  payload: {
    loteId: null,
    novoNome: 'Novilhas compradas',
    pastoId: I.pastoIpe,
    linhas: [
      {
        categoriaId: I.garrote,
        sexo: 'macho',
        era: '2026-01-01',
        racaId: null,
        racaFazendaId: null,
        cabecas: 10,
        pesoMedioKg: null,
      },
    ],
    gta: null,
  },
};

function montar() {
  const lancamentos = criarLancamentosEmMemoria(pacoteDoCampoDeTeste({ versoes: {} }));
  const dependencias = {
    lancamentos,
    autores: criarAutoresDoCampoEmMemoria({}),
    relogio: criarRelogioEmMemoria(AGORA_NO_CAMPO),
    ids: criarGeradorDeIdEmMemoria('01900000-0000-7000-9000'),
  };
  const registrar = criarRegistrarLancamento(dependencias);
  const enviar = (lancamento: LancamentoDoCampo, usuario: UsuarioParaAutorizar = CAPATAZ) =>
    registrar({ usuario, aparelhoId: 'celular-a', segredoHash: 'a'.repeat(64), lancamento });
  return { lancamentos, enviar, decidir: criarDecidirLancamento(dependencias) };
}

async function rejeitado(fato: FatoDoCampo, decisor: UsuarioParaAutorizar, motivo: string) {
  const montado = montar();
  const original = lancamentoDeTeste(fato);
  expect(await montado.enviar(original)).toMatchObject({ valor: { situacao: 'aguardando_aprovacao' } });
  const decidido = await montado.decidir({
    fazendaId: I.fazenda,
    eventoId: original.id,
    usuario: decisor,
    decisao: 'rejeitado',
    motivo,
  });
  expect(decidido).toEqual({ ok: true, valor: 'rejeitado' });
  return { ...montado, original };
}

const eventoNoPacote = (lancamentos: ReturnType<typeof montar>['lancamentos'], id: string) =>
  lancamentos.pacoteAtual().eventos.find((evento) => evento.id === id);

describe('C4 · D-967 · D-970 · a recusa volta para a origem e o reenvio vira nova versão', () => {
  it('a transferência recusada leva o motivo no pacote e o lote volta a contar na origem', async () => {
    const { lancamentos, original } = await rejeitado(transferencia(100), GERENTE, 'Faltou contar 2 garrotes');
    expect(eventoNoPacote(lancamentos, original.id)).toMatchObject({
      situacao: 'rejeitado',
      motivo: 'Faltou contar 2 garrotes',
    });
  });

  it('o reenvio da transferência corrigida entra ligado à recusada e pede aprovação de novo', async () => {
    const { lancamentos, enviar, original } = await rejeitado(transferencia(100), GERENTE, 'Faltou contar 2');
    const reenvio = lancamentoDeTeste(transferencia(98), { corrigeEventoId: original.id });
    expect(await enviar(reenvio)).toMatchObject({ valor: { situacao: 'aguardando_aprovacao' } });
    expect(eventoNoPacote(lancamentos, reenvio.id)).toMatchObject({ corrigeEventoId: original.id });
    expect(eventoNoPacote(lancamentos, original.id)?.situacao).toBe('rejeitado');
  });

  it('a compra recusada também volta com o motivo e é reenviada ligada à recusada', async () => {
    const { lancamentos, enviar, original } = await rejeitado(COMPRA, ADMIN, 'Sem GTA');
    expect(eventoNoPacote(lancamentos, original.id)?.motivo).toBe('Sem GTA');
    const reenvio = lancamentoDeTeste(
      { ...COMPRA, payload: { ...COMPRA.payload, gta: 'MT-123' } },
      { corrigeEventoId: original.id },
    );
    expect(await enviar(reenvio)).toMatchObject({ valor: { situacao: 'aguardando_aprovacao' } });
    expect(eventoNoPacote(lancamentos, reenvio.id)?.corrigeEventoId).toBe(original.id);
  });

  it('não se reenvia duas vezes a mesma recusa, nem a de outra pessoa, nem com outro tipo', async () => {
    const { enviar, original } = await rejeitado(transferencia(100), GERENTE, 'Faltou contar 2');
    expect(await enviar(lancamentoDeTeste(transferencia(98), { corrigeEventoId: original.id }))).toMatchObject({
      ok: true,
    });
    expect(await enviar(lancamentoDeTeste(transferencia(97), { corrigeEventoId: original.id }))).toMatchObject({
      erro: { codigo: 'reenvio_invalido' },
    });
    const outra = await rejeitado(transferencia(100), GERENTE, 'Faltou contar 2');
    expect(
      await outra.enviar(lancamentoDeTeste(transferencia(98), { corrigeEventoId: outra.original.id }), GERENTE),
    ).toMatchObject({ erro: { codigo: 'reenvio_invalido' } });
    expect(await outra.enviar(lancamentoDeTeste(COMPRA, { corrigeEventoId: outra.original.id }))).toMatchObject({
      erro: { codigo: 'reenvio_invalido' },
    });
  });

  it('não se reenvia o que não foi rejeitado', async () => {
    const { enviar } = montar();
    const pendente = lancamentoDeTeste(transferencia(100));
    await enviar(pendente);
    expect(await enviar(lancamentoDeTeste(transferencia(98), { corrigeEventoId: pendente.id }))).toMatchObject({
      erro: { codigo: 'reenvio_invalido' },
    });
  });
});
