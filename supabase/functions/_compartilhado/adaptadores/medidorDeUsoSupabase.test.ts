import assert from 'node:assert/strict';
import { verificarContratoDoMedidorDeUso } from '@central/aplicacao/testes';
import { AMBIENTE_DO_POSTGREST_FALSO, comPostgrestFalso } from '../testes/postgrestFalso.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarMedidorDeUsoSupabase } from './medidorDeUsoSupabase.ts';

const RESERVA = '0190f3a2-7c4e-7a10-9b1d-0000000000ab';
const SEGUNDA_RESERVA = '0190f3a2-7c4e-7a10-9b1d-0000000000ac';
const PESSOA = '0190f3a2-7c4e-7a10-9b1d-2f3c4d5e6f70';

function medidor(url: string) {
  return criarMedidorDeUsoSupabase(criarClienteDoServidor({ urlDoSupabase: url, ...AMBIENTE_DO_POSTGREST_FALSO }));
}

function erroDoPostgrest(codigo: string) {
  return Response.json({ code: codigo, message: 'falha de teste', details: '', hint: '' }, { status: 400 });
}

Deno.test('D-996 · D-1000 · medidor de uso no Supabase', async (t) => {
  await t.step('cumpre o contrato da porta', async () => {
    const reservas = [
      [{ liberado: true, motivo: null, reserva_id: RESERVA }],
      [{ liberado: false, motivo: 'limite_diario', reserva_id: null }],
      [{ liberado: false, motivo: 'servico_desligado', reserva_id: null }],
      [{ liberado: true, motivo: null, reserva_id: null }],
      [{ liberado: true, motivo: null, reserva_id: SEGUNDA_RESERVA }],
    ];
    const confirmacoes = [
      () => new Response(null, { status: 204 }),
      () => erroDoPostgrest('55000'),
      () => erroDoPostgrest('P0002'),
      () => erroDoPostgrest('MD001'),
      () => erroDoPostgrest('22023'),
    ];
    const respostas = {
      'rpc/reservar_consumo': () => Response.json(reservas.shift() ?? []),
      'rpc/confirmar_consumo': () => (confirmacoes.shift() ?? (() => new Response(null, { status: 204 })))(),
      estado_dos_servicos: () =>
        Response.json([
          { servico: 'email', ligado: true },
          { servico: 'ia', ligado: false },
        ]),
    };

    await comPostgrestFalso(respostas, async (url) => {
      await verificarContratoDoMedidorDeUso(() => medidor(url));
    });
  });

  await t.step('manda o serviço, o valor e a pessoa da cota na reserva', async () => {
    const respostas = {
      'rpc/reservar_consumo': () => Response.json([{ liberado: true, motivo: null, reserva_id: RESERVA }]),
    };

    await comPostgrestFalso(respostas, async (url, pedidos) => {
      const resultado = await medidor(url).reservar({ servico: 'ia', quantidadeOuCusto: 2.5, pessoaId: PESSOA });

      assert.ok(resultado.ok);
      assert.deepEqual(resultado.valor, { liberado: true, reservaId: RESERVA });
      assert.equal(pedidos.at(0)?.caminho, 'rpc/reservar_consumo');
      assert.deepEqual(pedidos.at(0)?.corpo, {
        p_servico: 'ia',
        p_quantidade_ou_custo: 2.5,
        p_pessoa_id: PESSOA,
      });
    });
  });

  await t.step('sem pessoa, o corpo não leva a cota por pessoa', async () => {
    const respostas = {
      'rpc/reservar_consumo': () => Response.json([{ liberado: true, motivo: null, reserva_id: RESERVA }]),
    };

    await comPostgrestFalso(respostas, async (url, pedidos) => {
      await medidor(url).reservar({ servico: 'email', quantidadeOuCusto: 150 });

      assert.deepEqual(pedidos.at(0)?.corpo, { p_servico: 'email', p_quantidade_ou_custo: 150 });
    });
  });

  await t.step('motivo de recusa fora da lista é defeito, não recusa silenciosa', async () => {
    const respostas = {
      'rpc/reservar_consumo': () => Response.json([{ liberado: false, motivo: 'sem_saldo', reserva_id: null }]),
    };

    await comPostgrestFalso(respostas, async (url) => {
      await assert.rejects(
        async () => medidor(url).reservar({ servico: 'email', quantidadeOuCusto: 1 }),
        /motivo de recusa desconhecido/,
      );
    });
  });

  await t.step('erro de confirmação que o medidor não conhece vira falha de servidor', async () => {
    const respostas = { 'rpc/confirmar_consumo': () => erroDoPostgrest('XX000') };

    await comPostgrestFalso(respostas, async (url) => {
      const resultado = await medidor(url).confirmar({ reservaId: RESERVA, quantidadeOuCusto: 1 });

      assert.deepEqual(resultado, { ok: false, erro: { codigo: 'falha_no_servidor' } });
    });
  });

  await t.step('MD001 é acima da reserva e 22023 é valor inválido, sem confundir os dois', async () => {
    const respostas = {
      'rpc/confirmar_consumo': (() => {
        const codigos = ['MD001', '22023'];
        return () => erroDoPostgrest(codigos.shift() ?? 'XX000');
      })(),
    };

    await comPostgrestFalso(respostas, async (url) => {
      const acima = await medidor(url).confirmar({ reservaId: RESERVA, quantidadeOuCusto: 2 });
      const negativo = await medidor(url).confirmar({ reservaId: RESERVA, quantidadeOuCusto: -1 });

      assert.deepEqual(acima, { ok: false, erro: { codigo: 'acima_da_reserva' } });
      assert.deepEqual(negativo, { ok: false, erro: { codigo: 'valor_invalido' } });
    });
  });

  await t.step('serviço que o app não conhece fica de fora da chave, sem derrubar a tela', async () => {
    const respostas = {
      estado_dos_servicos: () =>
        Response.json([
          { servico: 'email', ligado: true },
          { servico: 'faxes', ligado: true },
        ]),
    };

    await comPostgrestFalso(respostas, async (url) => {
      const estado = await medidor(url).estado();

      assert.ok(estado.ok);
      assert.deepEqual(estado.valor, { email: true });
    });
  });

  await t.step('linha nula na view é defeito da leitura', async () => {
    const respostas = {
      estado_dos_servicos: () => Response.json([{ servico: null, ligado: true }]),
    };

    await comPostgrestFalso(respostas, async (url) => {
      await assert.rejects(async () => medidor(url).estado(), /linha nula/);
    });
  });
});
