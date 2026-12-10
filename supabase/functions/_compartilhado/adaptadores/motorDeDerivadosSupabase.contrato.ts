import assert from 'node:assert/strict';
import {
  casosDoContratoDoMotorDeDerivados,
  casosDoUltimoLancamentoDoCampo,
} from '@central/aplicacao/testes/contratoDoMotorDeDerivados.ts';
import { criarRecalcularDerivados } from '@central/aplicacao';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarLeitorDaFazendaDoMotorSupabase } from './leitorDaFazendaDoMotorSupabase.ts';
import { criarLeitorDoNpsSupabase } from './leitorDoNpsSupabase.ts';
import { criarRepositorioDosAlertasDoMotorSupabase } from './repositorioDosAlertasDoMotorSupabase.ts';
import { criarRepositorioDosFatosDeAvisoSupabase } from './repositorioDosFatosDeAvisoSupabase.ts';
import {
  AGORA_DO_MOTOR_CONTRATO,
  criarFazendaDoMotor,
  criarFazendasDosCasosDoUltimoLancamento,
  criarFixturesDoMotor,
} from './motorDeDerivadosSupabase.cenario.ts';
import { MOTOR } from './motorDeDerivadosSupabase.fixtures.ts';

const URL = Deno.env.get('SUPABASE_URL') ?? '';
const CHAVE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

function portas(cliente: ReturnType<typeof criarClienteDoServidor>, agora: typeof AGORA_DO_MOTOR_CONTRATO) {
  return {
    fazenda: criarLeitorDaFazendaDoMotorSupabase(cliente),
    alertas: criarRepositorioDosAlertasDoMotorSupabase(cliente),
    fatos: criarRepositorioDosFatosDeAvisoSupabase(cliente),
    nps: criarLeitorDoNpsSupabase(cliente),
    relogio: { agora: () => agora },
  };
}

async function conferirMotor(cliente: ReturnType<typeof criarClienteDoServidor>): Promise<void> {
  await criarFazendaDoMotor(cliente);
  const recalcular = criarRecalcularDerivados(portas(cliente, AGORA_DO_MOTOR_CONTRATO));
  const primeira = await recalcular({ fazendaId: MOTOR.fazenda });
  assert.deepEqual(primeira, {
    ok: true,
    valor: { fazendaId: MOTOR.fazenda, alertasAbertos: 2, alertasFechados: 0, fatosRegistrados: 2 },
  });

  const alertas = await cliente.from('alerta_da_fazenda').select('id').eq('fazenda_id', MOTOR.fazenda);
  const fatos = await cliente.from('fato_de_aviso').select('id').eq('fazenda_id', MOTOR.fazenda);
  assert.equal(alertas.error, null);
  assert.equal(fatos.error, null);
  assert.equal(alertas.data.length, 2);
  assert.equal(fatos.data.length, 2);

  const ids = alertas.data.map((alerta) => alerta.id);
  const auditoriaAntes = await cliente.from('auditoria').select('id').in('registro_id', ids);
  assert.equal(auditoriaAntes.error, null);
  assert.equal(auditoriaAntes.data.length, 2);

  const segunda = await recalcular({ fazendaId: MOTOR.fazenda });
  assert.deepEqual(segunda, {
    ok: true,
    valor: { fazendaId: MOTOR.fazenda, alertasAbertos: 0, alertasFechados: 0, fatosRegistrados: 0 },
  });

  const auditoriaDepois = await cliente.from('auditoria').select('id').in('registro_id', ids);
  const alertasDepois = await cliente.from('alerta_da_fazenda').select('id').eq('fazenda_id', MOTOR.fazenda);
  assert.equal(auditoriaDepois.error, null);
  assert.equal(alertasDepois.error, null);
  assert.equal(auditoriaDepois.data.length, 2);
  assert.equal(alertasDepois.data.length, 2);
}

Deno.test({
  name: 'ENG-223 · adaptadores do motor de derivados no Supabase',
  ignore: URL === '' || CHAVE === '',
  async fn(t) {
    const cliente = criarClienteDoServidor({ urlDoSupabase: URL, chaveDeServico: CHAVE });
    const cenario = await criarFixturesDoMotor(cliente);
    const contrato = portas(cliente, cenario.ultimoLancamentoEm);
    for (const caso of casosDoContratoDoMotorDeDerivados(contrato, cenario)) {
      await t.step(caso.nome, caso.verificar);
    }
    await criarFazendasDosCasosDoUltimoLancamento(cliente);
    for (const caso of casosDoUltimoLancamentoDoCampo(contrato)) {
      await t.step(caso.nome, caso.verificar);
    }
    await t.step('duas execuções não criam alerta, fato nem auditoria nova', () => conferirMotor(cliente));
  },
});
