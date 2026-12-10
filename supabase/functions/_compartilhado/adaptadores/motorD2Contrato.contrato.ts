import assert from 'node:assert/strict';
import type { AmbienteDoServidor } from './ambiente.ts';
import { comporMotorDeDerivados } from './motorDeDerivadosDoServidor.ts';
import { criarClienteDoServidor, type ClienteDoServidor } from './clienteDoServidor.ts';
import {
  D2,
  inserirAplicacaoSanitaria,
  inserirNovaMorte,
  montarCenarioD2,
  publicarPan,
} from './cenarioDoD2Contrato.ts';
import {
  criarVersaoDeAlertasDeHoje,
  criarVersaoDeAlertasNaoVigente,
  registrarAjusteDeMortalidade,
} from './ajustesDoD2Contrato.ts';
import { instante } from './motorDeDerivadosSupabase.fixtures.ts';
import { republicarCalendario } from './republicacaoDoCalendarioContrato.ts';

const URL = Deno.env.get('SUPABASE_URL') ?? '';
const CHAVE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const DIA_DO_D2_CONTRATO = '2026-12-10';
const AGORA_DO_D2_CONTRATO = instante(`${DIA_DO_D2_CONTRATO}T12:00:00.000Z`);
const RELOGIO = { agora: () => AGORA_DO_D2_CONTRATO };

function ambienteDoContrato(): AmbienteDoServidor {
  return { urlDoSupabase: URL, chaveDeServico: CHAVE, chaveAnonima: CHAVE };
}

async function alertasAbertos(cliente: ClienteDoServidor, tipo: string): Promise<number> {
  const { data, error } = await cliente
    .from('alerta_da_fazenda')
    .select('id')
    .eq('fazenda_id', D2.fazenda)
    .eq('tipo', tipo)
    .eq('situacao', 'aberto');
  assert.equal(error, null);
  return data.length;
}

async function idsDosAlertas(cliente: ClienteDoServidor): Promise<ReadonlyArray<string>> {
  const { data, error } = await cliente.from('alerta_da_fazenda').select('id').eq('fazenda_id', D2.fazenda);
  assert.equal(error, null);
  return data.map((alerta) => alerta.id);
}

async function contarAuditoria(cliente: ClienteDoServidor, ids: ReadonlyArray<string>): Promise<number> {
  const { data, error } = await cliente.from('auditoria').select('id').in('registro_id', ids);
  assert.equal(error, null);
  return data.length;
}

async function conferirAsQuatro(cliente: ClienteDoServidor): Promise<void> {
  for (const tipo of ['mortalidade_anormal', 'estoque_acabando', 'sanitario_atrasado', 'categoria_sem_plano_no_pan']) {
    assert.equal(await alertasAbertos(cliente, tipo), 1);
  }
}

async function executar(
  motor: ReturnType<typeof comporMotorDeDerivados>,
): Promise<{ readonly alertasAbertos: number; readonly fatosRegistrados: number }> {
  const resultado = await motor.recalcularDerivados({ fazendaId: D2.fazenda });
  if (!resultado.ok) throw new Error('D2.1: o motor falhou');
  return resultado.valor;
}

async function conferirIdempotencia({ cliente, motor, t }: ContextoDoTeste): Promise<void> {
  await t.step('as quatro regras abrem com as fontes reais', async () => {
    await executar(motor);
    await conferirAsQuatro(cliente);
  });
  const ids = await idsDosAlertas(cliente);
  const auditoriaAntes = await contarAuditoria(cliente, ids);
  await t.step('a 2ª execução sem mudança não cria alerta nem auditoria', async () => {
    const resumo = await executar(motor);
    assert.equal(resumo.alertasAbertos, 0);
    assert.equal(resumo.fatosRegistrados, 0);
    assert.equal(await contarAuditoria(cliente, ids), auditoriaAntes);
  });
}

type ContextoDoTeste = {
  readonly cliente: ClienteDoServidor;
  readonly motor: ReturnType<typeof comporMotorDeDerivados>;
  readonly cenario: { readonly autor: string; readonly categoriaId: string };
  readonly t: Deno.TestContext;
};

async function baseDoAjuste(
  cliente: ClienteDoServidor,
): Promise<{ readonly vigente: string; readonly ajuste: string }> {
  const vigente = await cliente.from('padrao_versao_vigente').select('id').eq('tipo', 'alertas').maybeSingle();
  const ajuste = await cliente
    .from('padrao_ajuste_fazenda')
    .select('padrao_versao_id')
    .eq('fazenda_id', D2.fazenda)
    .eq('chave', 'mortalidade.percentual')
    .eq('ativo', true)
    .maybeSingle();
  if (vigente.error !== null || vigente.data === null) throw new Error('D2.1: sem versão vigente de alertas');
  if (ajuste.error !== null || ajuste.data === null) throw new Error('D2.1: sem ajuste ativo');
  return { vigente: vigente.data.id, ajuste: ajuste.data.padrao_versao_id };
}

async function conferirVersaoNaoVigente({ cliente, motor, cenario, t }: ContextoDoTeste): Promise<void> {
  await t.step('a versão publicada não vigente não muda o limite', async () => {
    await criarVersaoDeAlertasNaoVigente(cliente, cenario.autor);
    await executar(motor);
    assert.equal(await alertasAbertos(cliente, 'mortalidade_anormal'), 1);
  });
}

async function conferirVigenciaDeHoje({ cliente, motor, cenario, t }: ContextoDoTeste): Promise<void> {
  await t.step('a versão que começa hoje passa a valer e muda o limite', async () => {
    await criarVersaoDeAlertasDeHoje(cliente, cenario.autor, DIA_DO_D2_CONTRATO);
    await executar(motor);
    assert.equal(await alertasAbertos(cliente, 'mortalidade_anormal'), 0);
    assert.equal(await alertasAbertos(cliente, 'estoque_acabando'), 1);
  });
  await t.step('o ajuste novo aponta para a versão de hoje e reabre a mortalidade', async () => {
    await registrarAjusteDeMortalidade(cliente, cenario.autor, 0.1);
    const base = await baseDoAjuste(cliente);
    assert.equal(base.vigente, D2.versaoDeHoje);
    assert.equal(base.ajuste, base.vigente);
    await executar(motor);
    assert.equal(await alertasAbertos(cliente, 'mortalidade_anormal'), 1);
  });
}

async function conferirMortalidade({ cliente, motor, cenario, t }: ContextoDoTeste): Promise<void> {
  await t.step('a mortalidade fecha quando a morte é rejeitada', async () => {
    const { error } = await cliente.from('evento').update({ situacao: 'rejeitado' }).eq('id', D2.morte);
    assert.equal(error, null);
    await executar(motor);
    assert.equal(await alertasAbertos(cliente, 'mortalidade_anormal'), 0);
  });
  await t.step('o ajuste do consultor muda o limite da mortalidade', async () => {
    await inserirNovaMorte(cliente, cenario.autor);
    await executar(motor);
    assert.equal(await alertasAbertos(cliente, 'mortalidade_anormal'), 1);
    await registrarAjusteDeMortalidade(cliente, cenario.autor);
    const base = await baseDoAjuste(cliente);
    assert.equal(base.ajuste, base.vigente);
    await executar(motor);
    assert.equal(await alertasAbertos(cliente, 'mortalidade_anormal'), 0);
  });
}

async function conferirEstoque({ cliente, motor, t }: ContextoDoTeste): Promise<void> {
  await t.step('o estoque fecha quando o saldo sobe', async () => {
    const { error } = await cliente.from('estoque_saldo').update({ sacos: 100, versao: 1 }).eq('id', D2.saldo);
    assert.equal(error, null);
    await executar(motor);
    assert.equal(await alertasAbertos(cliente, 'estoque_acabando'), 0);
  });
}

async function conferirSanitario({ cliente, motor, cenario, t }: ContextoDoTeste): Promise<void> {
  await t.step('o sanitário fecha com a aplicação do item', async () => {
    await inserirAplicacaoSanitaria(cliente, cenario.autor);
    await executar(motor);
    assert.equal(await alertasAbertos(cliente, 'sanitario_atrasado'), 0);
  });
}

async function conferirRepublicacao({ cliente, motor, cenario, t }: ContextoDoTeste): Promise<void> {
  await t.step('a aplicação da v1 conta na v2; item novo ou mudado atrasa', async () => {
    await republicarCalendario(cliente, cenario.autor, cenario.categoriaId);
    await executar(motor);
    const { data, error } = await cliente
      .from('alerta_da_fazenda')
      .select('origem_id')
      .eq('fazenda_id', D2.fazenda)
      .eq('tipo', 'sanitario_atrasado')
      .eq('situacao', 'aberto');
    assert.equal(error, null);
    const origens = data.map((alerta) => alerta.origem_id);
    assert.equal(origens.includes(D2.itemRepublicadoMesmo), false);
    assert.equal(origens.includes(D2.itemRepublicadoMudado), true);
  });
}

async function conferirPan({ cliente, motor, cenario, t }: ContextoDoTeste): Promise<void> {
  await t.step('o PAN fecha quando é publicado cobrindo a categoria', async () => {
    await publicarPan(cliente, cenario.autor, cenario.categoriaId);
    await executar(motor);
    assert.equal(await alertasAbertos(cliente, 'categoria_sem_plano_no_pan'), 0);
  });
}

Deno.test({
  name: 'D2.1 · os leitores reais do D2 abrem e fecham as quatro regras no banco',
  ignore: URL === '' || CHAVE === '',
  async fn(t) {
    const cliente = criarClienteDoServidor({ urlDoSupabase: URL, chaveDeServico: CHAVE });
    const cenario = await montarCenarioD2(cliente);
    const motor = comporMotorDeDerivados(ambienteDoContrato(), RELOGIO);

    const contexto = { cliente, motor, cenario, t };
    await conferirIdempotencia(contexto);
    await conferirVersaoNaoVigente(contexto);
    await conferirVigenciaDeHoje(contexto);
    await conferirMortalidade(contexto);
    await conferirEstoque(contexto);
    await conferirSanitario(contexto);
    await conferirRepublicacao(contexto);
    await conferirPan(contexto);
  },
});
