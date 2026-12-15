import assert from 'node:assert/strict';
import type { AmbienteDoServidor } from './ambiente.ts';
import { criarClienteDoServidor, type ClienteDoServidor } from './clienteDoServidor.ts';
import { criarCadastro, criarUsuario } from './motorDeDerivadosSupabase.fixtures.ts';
import { comporMotorDeDerivados } from './motorDeDerivadosDoServidor.ts';
import { relogioDoServidor } from './relogio.ts';

const URL = Deno.env.get('SUPABASE_URL') ?? '';
const CHAVE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const MS_POR_DIA = 86_400_000;
const SHA = 'a3f1c2d4e5b6a7980123456789abcdef0123456789abcdef0123456789abcdef';

const IDS = {
  cliente: 'd2500000-0000-4000-8000-000000000001',
  fazenda: 'd2500000-0000-4000-8000-000000000002',
  contrato: 'd2500000-0000-4000-8000-000000000003',
  visita: 'd2500000-0000-4000-8000-000000000004',
  versao: 'd2500000-0000-4000-8000-000000000005',
  padrao: 'd2500000-0000-4000-8000-000000000006',
  equipe: 'd2500000-0000-4000-8000-000000000007',
  atribuicao: 'd2500000-0000-4000-8000-000000000008',
  documento: 'd2500000-0000-4000-8000-000000000009',
  documentoVersao: 'd2500000-0000-4000-8000-00000000000a',
  entrega: 'd2500000-0000-4000-8000-00000000000b',
} as const;

function diaDeHoje(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Cuiaba' }).format(relogioDoServidor.agora());
}

function diaMais(dia: string, dias: number): string {
  return new Date(Date.parse(`${dia}T12:00:00.000Z`) + dias * MS_POR_DIA).toISOString().slice(0, 10);
}

function exigir(error: { readonly message: string } | null): void {
  if (error !== null) throw new Error(`D2.5 entregas: ${error.message}`);
}

async function publicarPrazosDeHoje(cliente: ClienteDoServidor, autor: string, hoje: string): Promise<void> {
  const { data, error } = await cliente.from('padrao_versao').select('numero').eq('tipo', 'alertas');
  exigir(error);
  const numero = Math.max(0, ...(data ?? []).map((versao) => versao.numero)) + 1;
  exigir((await cliente.from('padrao_versao').insert({ id: IDS.versao, tipo: 'alertas', numero })).error);
  const documento = await cliente.from('padrao_documento').insert({
    id: IDS.padrao,
    padrao_versao_id: IDS.versao,
    padrao_tipo: 'alertas',
    conteudo: {
      tipo: 'alertas',
      itens: [
        { id: 'entrega-relatorio-da-visita', limite: '7 dias depois da visita concluída' },
        { id: 'entrega-fechamento', limite: 'até o dia 10 do mês seguinte' },
        { id: 'entrega-pan', limite: 'até o dia 15 de janeiro do ano' },
      ],
    },
  });
  exigir(documento.error);
  const publicada = await cliente
    .from('padrao_versao')
    .update({ estado: 'publicada', vigente_desde: hoje, publicado_por: autor, publicado_em: `${hoje}T12:00:00.000Z` })
    .eq('id', IDS.versao);
  exigir(publicada.error);
}

async function criarConsultorComPrazos(cliente: ClienteDoServidor, hoje: string): Promise<string> {
  const autor = await criarUsuario(cliente, {
    email: 'd25entregas@contrato.teste',
    nome: 'Consultor D2.5',
    tipo: 'maxima',
  });
  await criarCadastro(cliente, {
    cliente: IDS.cliente,
    fazenda: IDS.fazenda,
    cpf: '10000000795',
    nome: 'Fazenda D2.5',
  });
  exigir(
    (await cliente.from('equipe_maxima').insert({ id: IDS.equipe, usuario_id: autor, papel: 'consultor', ativo: true }))
      .error,
  );
  const atribuicao = await cliente.from('atribuicao_cliente').insert({
    id: IDS.atribuicao,
    cliente_id: IDS.cliente,
    consultor_id: autor,
    tipo: 'responsavel',
    inicio: '2020-01-01',
  });
  exigir(atribuicao.error);
  await publicarPrazosDeHoje(cliente, autor, hoje);
  return autor;
}

async function criarContratoEVisita(cliente: ClienteDoServidor, autor: string, hoje: string): Promise<void> {
  const contrato = await cliente.from('contrato').insert({
    id: IDS.contrato,
    cliente_id: IDS.cliente,
    versao: 1,
    inicio: diaMais(hoje, -100),
    fim: diaMais(hoje, 400),
    renovacao: 'manual',
    fazendas: [{ fazendaId: IDS.fazenda, frequencia: 'mensal' }],
    situacao: 'vigente',
  });
  exigir(contrato.error);
  await concluirVisitaSemRelatorio(cliente, autor, diaMais(hoje, -10));
}

async function concluirVisitaSemRelatorio(cliente: ClienteDoServidor, autor: string, visita: string): Promise<void> {
  const { error } = await cliente.from('visita').insert({
    id: IDS.visita,
    fazenda_id: IDS.fazenda,
    versao: 1,
    consultor_id: autor,
    dia: visita,
    hora: '08:00',
    objetivo: 'Visita sem relatório entregue',
    situacao: 'concluida',
    roteiro: [],
    km_inicial: 100,
    km_final: 100,
    checkin_em: `${visita}T12:00:00.000Z`,
    checkout_em: `${visita}T15:00:00.000Z`,
    relatorio: 'Visita feita',
  });
  exigir(error);
}

async function montarCenario(cliente: ClienteDoServidor, hoje: string): Promise<string> {
  const autor = await criarConsultorComPrazos(cliente, hoje);
  await criarContratoEVisita(cliente, autor, hoje);
  return autor;
}

async function entregarRelatorio(cliente: ClienteDoServidor, autor: string, hoje: string): Promise<void> {
  const ano = Number(hoje.slice(0, 4));
  exigir(
    (
      await cliente
        .from('documento')
        .insert({ id: IDS.documento, fazenda_id: IDS.fazenda, tipo: 'relatorio_visita', ano, visita_id: IDS.visita })
    ).error,
  );
  exigir(
    (
      await cliente
        .from('documento_versao')
        .insert({ id: IDS.documentoVersao, fazenda_id: IDS.fazenda, documento_id: IDS.documento, numero: 1 })
    ).error,
  );
  const entrega = await cliente.from('entrega').insert({
    id: IDS.entrega,
    fazenda_id: IDS.fazenda,
    documento_versao_id: IDS.documentoVersao,
    arquivo_caminho: `${IDS.fazenda}/${IDS.entrega}.pdf`,
    arquivo_sha256: SHA,
    arquivo_bytes: 1024,
    entregue_por: autor,
  });
  exigir(entrega.error);
}

async function abertos(cliente: ClienteDoServidor, tipo: string): Promise<ReadonlyArray<string | null>> {
  const { data, error } = await cliente
    .from('alerta_da_fazenda')
    .select('origem_id')
    .eq('fazenda_id', IDS.fazenda)
    .eq('tipo', tipo)
    .eq('situacao', 'aberto');
  assert.equal(error, null);
  return data.map((alerta) => alerta.origem_id);
}

function ambienteDoContrato(): AmbienteDoServidor {
  return { urlDoSupabase: URL, chaveDeServico: CHAVE, chaveAnonima: CHAVE };
}

async function ajustarPrazoDoRelatorio(cliente: ClienteDoServidor, autor: string, dias: number): Promise<void> {
  const { error } = await cliente.rpc('registrar_ajuste_dos_alertas_da_fazenda', {
    p_fazenda_id: IDS.fazenda,
    p_valores: { 'entrega.relatorio_dias': dias },
    p_justificativa: 'Cliente combinou prazo maior para o relatório',
    p_autor_id: autor,
  });
  exigir(error);
}

Deno.test({
  name: 'D2.5 · D-1040 · D-191 · o relatório atrasado abre pelos leitores reais, muda com o ajuste e fecha com a entrega',
  ignore: URL === '' || CHAVE === '',
  async fn(t) {
    const cliente = criarClienteDoServidor({ urlDoSupabase: URL, chaveDeServico: CHAVE });
    const hoje = diaDeHoje();
    const autor = await montarCenario(cliente, hoje);
    const motor = comporMotorDeDerivados(ambienteDoContrato(), relogioDoServidor);
    const executar = async () => {
      const resultado = await motor.recalcularDerivados({ fazendaId: IDS.fazenda });
      if (!resultado.ok) throw new Error('D2.5 entregas: o motor falhou');
    };
    await t.step('a visita concluída há 10 dias sem relatório abre o alerta da visita', async () => {
      await executar();
      assert.deepEqual(await abertos(cliente, 'relatorio_atrasado'), [IDS.visita]);
    });
    await t.step('D-193 · com o prazo do cliente em 15 dias o alerta fecha', async () => {
      await ajustarPrazoDoRelatorio(cliente, autor, 15);
      await executar();
      assert.deepEqual(await abertos(cliente, 'relatorio_atrasado'), []);
    });
    await t.step('de volta a 7 dias ele reabre, e a entrega do relatório o fecha', async () => {
      await ajustarPrazoDoRelatorio(cliente, autor, 7);
      await executar();
      assert.deepEqual(await abertos(cliente, 'relatorio_atrasado'), [IDS.visita]);
      await entregarRelatorio(cliente, autor, hoje);
      await executar();
      assert.deepEqual(await abertos(cliente, 'relatorio_atrasado'), []);
    });
  },
});
