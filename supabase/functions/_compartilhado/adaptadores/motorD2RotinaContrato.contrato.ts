import assert from 'node:assert/strict';
import type { AmbienteDoServidor } from './ambiente.ts';
import { criarClienteDoServidor, type ClienteDoServidor } from './clienteDoServidor.ts';
import { criarCadastro, criarUsuario } from './motorDeDerivadosSupabase.fixtures.ts';
import { comporMotorDeDerivados } from './motorDeDerivadosDoServidor.ts';
import { relogioDoServidor } from './relogio.ts';

const URL = Deno.env.get('SUPABASE_URL') ?? '';
const CHAVE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const MS_POR_DIA = 86_400_000;

const ROTINA = {
  cliente: 'cae10000-0000-4000-8000-000000000001',
  fazenda: 'cae20000-0000-4000-8000-000000000001',
  contrato: 'cae30000-0000-4000-8000-000000000001',
  visita: 'cae40000-0000-4000-8000-000000000001',
  versao: 'cae50000-0000-4000-8000-000000000001',
  documento: 'cae60000-0000-4000-8000-000000000001',
  equipe: 'cae70000-0000-4000-8000-000000000001',
  atribuicao: 'cae80000-0000-4000-8000-000000000001',
} as const;

function diaDeHoje(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Cuiaba' }).format(relogioDoServidor.agora());
}

function diaMais(dia: string, dias: number): string {
  return new Date(Date.parse(`${dia}T12:00:00.000Z`) + dias * MS_POR_DIA).toISOString().slice(0, 10);
}

function exigir(error: { readonly message: string } | null): void {
  if (error !== null) throw new Error(`D2 rotina: ${error.message}`);
}

async function proximoNumeroDeAlertas(cliente: ClienteDoServidor): Promise<number> {
  const { data, error } = await cliente
    .from('padrao_versao')
    .select('numero')
    .eq('tipo', 'alertas')
    .order('numero', { ascending: false })
    .limit(1)
    .maybeSingle();
  exigir(error);
  return (data?.numero ?? 0) + 1;
}

async function publicarAlertasDeHoje(cliente: ClienteDoServidor, autor: string, hoje: string): Promise<void> {
  const numero = await proximoNumeroDeAlertas(cliente);
  exigir((await cliente.from('padrao_versao').insert({ id: ROTINA.versao, tipo: 'alertas', numero })).error);
  const documento = await cliente.from('padrao_documento').insert({
    id: ROTINA.documento,
    padrao_versao_id: ROTINA.versao,
    padrao_tipo: 'alertas',
    conteudo: {
      tipo: 'alertas',
      itens: [
        { id: 'mortalidade', limite: '> 2 % ao ano (12 meses)' },
        { id: 'estoque', limite: 'dura < 10 dias' },
        { id: 'renovacao', limite: 'faltam 90 dias' },
        { id: 'visita-fora-da-frequencia', limite: 'tolerância de 7 dias' },
      ],
    },
  });
  exigir(documento.error);
  const publicada = await cliente
    .from('padrao_versao')
    .update({ estado: 'publicada', vigente_desde: hoje, publicado_por: autor, publicado_em: `${hoje}T12:00:00.000Z` })
    .eq('id', ROTINA.versao);
  exigir(publicada.error);
}

async function criarConsultorDoCliente(cliente: ClienteDoServidor): Promise<string> {
  const autor = await criarUsuario(cliente, {
    email: 'd2rotina@contrato.teste',
    nome: 'Consultor da rotina D2',
    tipo: 'maxima',
  });
  await criarCadastro(cliente, {
    cliente: ROTINA.cliente,
    fazenda: ROTINA.fazenda,
    cpf: '10000000052',
    nome: 'Fazenda da rotina D2',
  });
  const equipe = await cliente
    .from('equipe_maxima')
    .insert({ id: ROTINA.equipe, usuario_id: autor, papel: 'consultor', ativo: true });
  exigir(equipe.error);
  const atribuicao = await cliente.from('atribuicao_cliente').insert({
    id: ROTINA.atribuicao,
    cliente_id: ROTINA.cliente,
    consultor_id: autor,
    tipo: 'responsavel',
    inicio: '2020-01-01',
  });
  exigir(atribuicao.error);
  return autor;
}

async function montarCenario(cliente: ClienteDoServidor, hoje: string): Promise<string> {
  const autor = await criarConsultorDoCliente(cliente);
  await publicarAlertasDeHoje(cliente, autor, hoje);
  const contrato = await cliente.from('contrato').insert({
    id: ROTINA.contrato,
    cliente_id: ROTINA.cliente,
    versao: 1,
    inicio: diaMais(hoje, -100),
    fim: diaMais(hoje, 30),
    renovacao: 'manual',
    fazendas: [{ fazendaId: ROTINA.fazenda, frequencia: 'mensal' }],
    situacao: 'vigente',
  });
  exigir(contrato.error);
  return autor;
}

function ambienteDoContrato(): AmbienteDoServidor {
  return { urlDoSupabase: URL, chaveDeServico: CHAVE, chaveAnonima: CHAVE };
}

async function abertos(cliente: ClienteDoServidor, tipo: string): Promise<number> {
  const { data, error } = await cliente
    .from('alerta_da_fazenda')
    .select('id')
    .eq('fazenda_id', ROTINA.fazenda)
    .eq('tipo', tipo)
    .eq('situacao', 'aberto');
  assert.equal(error, null);
  return data.length;
}

async function auditoriaDosAlertas(cliente: ClienteDoServidor): Promise<number> {
  const alertas = await cliente.from('alerta_da_fazenda').select('id').eq('fazenda_id', ROTINA.fazenda);
  assert.equal(alertas.error, null);
  const ids = alertas.data.map((alerta) => alerta.id);
  const { data, error } = await cliente.from('auditoria').select('id').in('registro_id', ids);
  assert.equal(error, null);
  return data.length;
}

type Motor = ReturnType<typeof comporMotorDeDerivados>;

async function executar(motor: Motor): Promise<number> {
  const resultado = await motor.recalcularDerivados({ fazendaId: ROTINA.fazenda });
  if (!resultado.ok) throw new Error('D2 rotina: o motor falhou');
  return resultado.valor.alertasAbertos;
}

async function concluirVisita(cliente: ClienteDoServidor, autor: string, hoje: string): Promise<void> {
  const { error } = await cliente.from('visita').insert({
    id: ROTINA.visita,
    fazenda_id: ROTINA.fazenda,
    versao: 1,
    consultor_id: autor,
    dia: hoje,
    hora: '08:00',
    objetivo: 'Visita do contrato da rotina',
    situacao: 'concluida',
    roteiro: [],
    km_inicial: 100,
    km_final: 100,
    checkin_em: `${hoje}T12:00:00.000Z`,
    checkout_em: `${hoje}T15:00:00.000Z`,
    relatorio: 'Visita feita',
  });
  exigir(error);
}

type Contexto = {
  readonly cliente: ClienteDoServidor;
  readonly motor: Motor;
  readonly autor: string;
  readonly hoje: string;
  readonly t: Deno.TestContext;
};

async function conferirAberturaEIdempotencia({ cliente, motor, t }: Contexto): Promise<void> {
  await t.step('o contrato perto do fim e sem visita abre os dois alertas', async () => {
    await executar(motor);
    assert.equal(await abertos(cliente, 'renovacao_proxima'), 1);
    assert.equal(await abertos(cliente, 'visita_fora_da_frequencia'), 1);
  });
  await t.step('a 2ª execução sem mudança não abre alerta nem cria auditoria', async () => {
    const antes = await auditoriaDosAlertas(cliente);
    assert.equal(await executar(motor), 0);
    assert.equal(await auditoriaDosAlertas(cliente), antes);
  });
}

async function conferirFechamentos({ cliente, motor, autor, hoje, t }: Contexto): Promise<void> {
  await t.step('a visita concluída fecha o alerta de frequência', async () => {
    await concluirVisita(cliente, autor, hoje);
    await executar(motor);
    assert.equal(await abertos(cliente, 'visita_fora_da_frequencia'), 0);
    assert.equal(await abertos(cliente, 'renovacao_proxima'), 1);
  });
  await t.step('o contrato renovado para longe fecha o alerta de renovação', async () => {
    const { error } = await cliente
      .from('contrato')
      .update({ versao: 2, fim: diaMais(hoje, 400) })
      .eq('id', ROTINA.contrato);
    exigir(error);
    await executar(motor);
    assert.equal(await abertos(cliente, 'renovacao_proxima'), 0);
  });
}

async function conferirAjuste({ cliente, motor, autor, t }: Contexto): Promise<void> {
  await t.step('o ajuste do consultor para o cliente muda o prazo e reabre a renovação', async () => {
    const { error } = await cliente.rpc('registrar_ajuste_dos_alertas_da_fazenda', {
      p_fazenda_id: ROTINA.fazenda,
      p_valores: { 'renovacao.dias': 500 },
      p_justificativa: 'Cliente decide a renovação com antecedência',
      p_autor_id: autor,
    });
    exigir(error);
    await executar(motor);
    assert.equal(await abertos(cliente, 'renovacao_proxima'), 1);
  });
}

Deno.test({
  name: 'D2 · D-624 · D-1035 · renovação próxima e visita fora da frequência abrem e fecham pelos leitores reais',
  ignore: URL === '' || CHAVE === '',
  async fn(t) {
    const cliente = criarClienteDoServidor({ urlDoSupabase: URL, chaveDeServico: CHAVE });
    const hoje = diaDeHoje();
    const autor = await montarCenario(cliente, hoje);
    const motor = comporMotorDeDerivados(ambienteDoContrato(), relogioDoServidor);
    const contexto = { cliente, motor, autor, hoje, t };
    await conferirAberturaEIdempotencia(contexto);
    await conferirFechamentos(contexto);
    await conferirAjuste(contexto);
  },
});
