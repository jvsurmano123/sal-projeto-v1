import assert from 'node:assert/strict';
import {
  casosDoContratoDoMotorDeDerivados,
  casosDoUltimoLancamentoDoCampo,
} from '@central/aplicacao/testes/contratoDoMotorDeDerivados.ts';
import { criarRecalcularDerivados } from '@central/aplicacao';
import { podeLembrarDoNps } from '@central/dominio';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarLeitorDaFazendaDoMotorSupabase } from './leitorDaFazendaDoMotorSupabase.ts';
import { criarLeitorDaSaudeDoMotorSupabase } from './leitorDaSaudeDoMotorSupabase.ts';
import { criarLeitorDoNpsSupabase } from './leitorDoNpsSupabase.ts';
import { criarRepositorioDosAlertasDoMotorSupabase } from './repositorioDosAlertasDoMotorSupabase.ts';
import { criarRepositorioDosFatosDeAvisoSupabase } from './repositorioDosFatosDeAvisoSupabase.ts';
import { criarRepositorioDaSaudeSupabase } from './repositorioDaSaudeSupabase.ts';
import {
  AGORA_DO_MOTOR_CONTRATO,
  NPS_NO_FUSO,
  PAGINA_CURTA,
  PAGINA_CURTA_INVALIDOS,
  PAGINA_CURTA_NADA_CONTA,
  criarFazendaDaPaginaCurta,
  criarFazendaDaPaginaCurtaInvalida,
  criarFazendaDaPaginaCurtaSemContar,
  criarFazendaDoMotor,
  criarFazendasDosCasosDoUltimoLancamento,
  criarFixturesDoMotor,
  criarNpsNoFuso,
} from './motorDeDerivadosSupabase.cenario.ts';
import { MOTOR, dia } from './motorDeDerivadosSupabase.fixtures.ts';

const URL = Deno.env.get('SUPABASE_URL') ?? '';
const CHAVE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

function portas(cliente: ReturnType<typeof criarClienteDoServidor>, agora: typeof AGORA_DO_MOTOR_CONTRATO) {
  return {
    fazenda: criarLeitorDaFazendaDoMotorSupabase(cliente),
    alertas: criarRepositorioDosAlertasDoMotorSupabase(cliente),
    fatos: criarRepositorioDosFatosDeAvisoSupabase(cliente),
    nps: criarLeitorDoNpsSupabase(cliente),
    saude: {
      fonte: criarLeitorDaSaudeDoMotorSupabase(cliente),
      registro: criarRepositorioDaSaudeSupabase(cliente),
    },
    relogio: { agora: () => agora },
  };
}

async function contarAuditoria(
  cliente: ReturnType<typeof criarClienteDoServidor>,
  ids: ReadonlyArray<string>,
): Promise<number> {
  const { data, error } = await cliente.from('auditoria').select('id').in('registro_id', ids);
  assert.equal(error, null);
  return data.length;
}

async function alertasEFatos(
  cliente: ReturnType<typeof criarClienteDoServidor>,
  fazendaId: string,
): Promise<{ readonly alertas: ReadonlyArray<{ id: string }>; readonly fatos: ReadonlyArray<{ id: string }> }> {
  const alertas = await cliente.from('alerta_da_fazenda').select('id').eq('fazenda_id', fazendaId);
  const fatos = await cliente.from('fato_de_aviso').select('id').eq('fazenda_id', fazendaId);
  assert.equal(alertas.error, null);
  assert.equal(fatos.error, null);
  return { alertas: alertas.data, fatos: fatos.data };
}

async function lerCalculadoEm(cliente: ReturnType<typeof criarClienteDoServidor>): Promise<string> {
  const { data, error } = await cliente
    .from('saude_do_cliente')
    .select('calculado_em')
    .eq('fazenda_id', MOTOR.fazenda)
    .maybeSingle();
  assert.equal(error, null);
  if (data === null) throw new Error('Contrato do motor: a nota de saúde não foi gravada');
  return data.calculado_em;
}

async function conferirSaude(cliente: ReturnType<typeof criarClienteDoServidor>): Promise<void> {
  const contrato = portas(cliente, AGORA_DO_MOTOR_CONTRATO);
  const padrao = await contrato.saude.fonte.lerPadrao();
  if (!padrao.ok) throw new Error('Contrato do motor: o padrão de saúde não voltou');
  assert.equal(
    Object.values(padrao.valor.pesos).reduce((soma, peso) => soma + peso, 0),
    100,
  );
  assert.equal(padrao.valor.faixas.verde, 70);

  const fazenda = await contrato.fazenda.ler(MOTOR.fazenda);
  if (!fazenda.ok || fazenda.valor === null) throw new Error('Contrato do motor: a fazenda da nota não voltou');
  const fontes = await contrato.saude.fonte.lerFontes(fazenda.valor, dia('2026-12-09'));
  if (!fontes.ok) throw new Error('Contrato do motor: as fontes da nota não voltaram');
  assert.equal(fontes.valor.alertasAbertos.length, 2);
  assert.notEqual(fontes.valor.primeiroLancamentoEm, null);
  assert.deepEqual(fontes.valor.indicadores, []);

  const completa = await cliente.from('saude_do_cliente_completa').select('id').eq('fazenda_id', MOTOR.fazenda);
  assert.equal(completa.error, null);
  assert.equal(completa.data.length, 1);
}

async function conferirMotor(cliente: ReturnType<typeof criarClienteDoServidor>): Promise<void> {
  await criarFazendaDoMotor(cliente);
  const recalcular = criarRecalcularDerivados(portas(cliente, AGORA_DO_MOTOR_CONTRATO));
  const primeira = await recalcular({ fazendaId: MOTOR.fazenda });
  assert.deepEqual(primeira, {
    ok: true,
    valor: { fazendaId: MOTOR.fazenda, alertasAbertos: 2, alertasFechados: 0, fatosRegistrados: 2 },
  });

  const { alertas, fatos } = await alertasEFatos(cliente, MOTOR.fazenda);
  assert.equal(alertas.length, 2);
  assert.equal(fatos.length, 2);

  const ids = alertas.map((alerta) => alerta.id);
  const fatosIds = fatos.map((fato) => fato.id);
  const calculadoEmAntes = await lerCalculadoEm(cliente);
  const auditoriaAntes = await contarAuditoria(cliente, ids);
  const auditoriaDosFatosAntes = await contarAuditoria(cliente, fatosIds);
  assert.equal(auditoriaAntes, 2);

  const segunda = await recalcular({ fazendaId: MOTOR.fazenda });
  assert.deepEqual(segunda, {
    ok: true,
    valor: { fazendaId: MOTOR.fazenda, alertasAbertos: 0, alertasFechados: 0, fatosRegistrados: 0 },
  });

  await conferirSemRegravar({
    cliente,
    ids,
    fatosIds,
    calculadoEmAntes,
    auditoriaDosFatosAntes,
  });
}

async function conferirSemRegravar({
  cliente,
  ids,
  fatosIds,
  calculadoEmAntes,
  auditoriaDosFatosAntes,
}: {
  readonly cliente: ReturnType<typeof criarClienteDoServidor>;
  readonly ids: ReadonlyArray<string>;
  readonly fatosIds: ReadonlyArray<string>;
  readonly calculadoEmAntes: string;
  readonly auditoriaDosFatosAntes: number;
}): Promise<void> {
  const calculadoEmDepois = await lerCalculadoEm(cliente);
  assert.equal(calculadoEmDepois, calculadoEmAntes);
  await conferirSaude(cliente);
  const auditoriaDepois = await contarAuditoria(cliente, ids);
  const auditoriaDosFatosDepois = await contarAuditoria(cliente, fatosIds);
  const alertasDepois = await cliente.from('alerta_da_fazenda').select('id').eq('fazenda_id', MOTOR.fazenda);
  assert.equal(alertasDepois.error, null);
  assert.equal(auditoriaDepois, 2);
  assert.equal(auditoriaDosFatosDepois, auditoriaDosFatosAntes);
  assert.equal(alertasDepois.data.length, 2);
}

async function conferirNpsNoFuso(cliente: ReturnType<typeof criarClienteDoServidor>): Promise<void> {
  const contrato = portas(cliente, AGORA_DO_MOTOR_CONTRATO);
  const antes = await contrato.nps.lerCliente(NPS_NO_FUSO.clienteAntes);
  if (!antes.ok || antes.valor === null) throw new Error('Contrato do motor: cliente de antes do trimestre não voltou');
  assert.notEqual(podeLembrarDoNps(antes.valor, dia('2026-10-01')), null);

  const noTrimestre = await contrato.nps.lerCliente(NPS_NO_FUSO.clienteNoTrimestre);
  if (!noTrimestre.ok || noTrimestre.valor === null)
    throw new Error('Contrato do motor: cliente do trimestre não voltou');
  assert.equal(podeLembrarDoNps(noTrimestre.valor, dia('2026-10-01')), null);
}

async function conferirPaginaCurtaInvalida(
  cliente: ReturnType<typeof criarClienteDoServidor>,
  contrato: ReturnType<typeof portas>,
): Promise<void> {
  await criarFazendaDaPaginaCurtaInvalida(cliente);
  const lido = await contrato.fazenda.lerUltimoLancamentoEm(PAGINA_CURTA_INVALIDOS.fazenda);
  if (!lido.ok || lido.valor.em === null) throw new Error('Contrato do motor: o lançamento da 2ª página não voltou');
  assert.equal(lido.valor.em, Date.parse('2026-11-01T12:00:00.000Z'));
}

async function conferirPaginaCurtaSemContar(
  cliente: ReturnType<typeof criarClienteDoServidor>,
  contrato: ReturnType<typeof portas>,
): Promise<void> {
  await criarFazendaDaPaginaCurtaSemContar(cliente);
  const lido = await contrato.fazenda.lerUltimoLancamentoEm(PAGINA_CURTA_NADA_CONTA.fazenda);
  if (!lido.ok) throw new Error('Contrato do motor: a varredura sem lançamento falhou');
  assert.equal(lido.valor.em, null);
  assert.equal(lido.valor.temEventos, true);
}

Deno.test({
  name: 'ENG-223 · adaptadores do motor de derivados no Supabase',
  ignore: URL === '' || CHAVE === '',
  async fn(t) {
    const cliente = criarClienteDoServidor({ urlDoSupabase: URL, chaveDeServico: CHAVE });
    const cenario = await criarFixturesDoMotor(cliente);
    const contrato = portas(cliente, AGORA_DO_MOTOR_CONTRATO);
    for (const caso of casosDoContratoDoMotorDeDerivados(contrato, cenario)) {
      await t.step(caso.nome, caso.verificar);
    }
    await criarFazendasDosCasosDoUltimoLancamento(cliente);
    for (const caso of casosDoUltimoLancamentoDoCampo(contrato)) {
      await t.step(caso.nome, caso.verificar);
    }
    await criarFazendaDaPaginaCurta(cliente);
    await t.step('D-1016 · acha o lançamento com mais de 1000 visitas na frente', async () => {
      const lido = await contrato.fazenda.lerUltimoLancamentoEm(PAGINA_CURTA.fazenda);
      if (!lido.ok || lido.valor.em === null)
        throw new Error('Contrato do motor: o lançamento da página curta não voltou');
      assert.equal(lido.valor.em, Date.parse('2026-11-01T12:00:00.000Z'));
    });
    await t.step('D-1016 · pagina quando a 1ª página não tem autor válido', () =>
      conferirPaginaCurtaInvalida(cliente, contrato),
    );
    await t.step('D-1016 · a varredura termina quando nada conta', () =>
      conferirPaginaCurtaSemContar(cliente, contrato),
    );
    await t.step('duas execuções não criam alerta, fato nem auditoria nova', () => conferirMotor(cliente));
    await criarNpsNoFuso(cliente);
    await t.step('D-1012 · o NPS conta a criação da fazenda pelo fuso dela', () => conferirNpsNoFuso(cliente));
  },
});
