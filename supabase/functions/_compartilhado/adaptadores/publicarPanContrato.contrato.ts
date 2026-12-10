import assert from 'node:assert/strict';
import type { AmbienteDoServidor } from './ambiente.ts';
import { criarRegistrador } from '../log.ts';
import { comporDocumentosDoNucleo } from './composicaoDosDocumentos.ts';
import { comporMotorDeDerivados } from './motorDeDerivadosDoServidor.ts';
import { criarClienteDoServidor, type ClienteDoServidor } from './clienteDoServidor.ts';
import { criarCadastro, criarEvento, criarUsuario } from './motorDeDerivadosSupabase.fixtures.ts';
import { definirPublicarDocumento } from '../../publicar-documento/publicarDocumento.ts';
import { definirSalvarRascunho } from '../../salvar-rascunho/salvarRascunho.ts';

const URL = Deno.env.get('SUPABASE_URL') ?? '';
const CHAVE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const ANO = 2026;

type FazendaDoContrato = {
  readonly cliente: string;
  readonly fazenda: string;
  readonly vinculo: string;
  readonly evento: string;
  readonly lote: string;
  readonly composicao: string;
  readonly cpf: string;
};

const FAZENDA_A: FazendaDoContrato = {
  cliente: 'b9e20000-0000-4000-8000-000000000001',
  fazenda: 'b9e30000-0000-4000-8000-000000000001',
  vinculo: 'b9e40000-0000-4000-8000-000000000001',
  evento: 'b9e50000-0000-4000-8000-000000000001',
  lote: 'b9e60000-0000-4000-8000-000000000001',
  composicao: 'b9e70000-0000-4000-8000-000000000001',
  cpf: '10000000041',
};

const FAZENDA_B: FazendaDoContrato = {
  cliente: 'b9e20000-0000-4000-8000-000000000002',
  fazenda: 'b9e30000-0000-4000-8000-000000000002',
  vinculo: 'b9e40000-0000-4000-8000-000000000002',
  evento: 'b9e50000-0000-4000-8000-000000000002',
  lote: 'b9e60000-0000-4000-8000-000000000002',
  composicao: 'b9e70000-0000-4000-8000-000000000002',
  cpf: '10000000042',
};

function ambienteDoContrato(): AmbienteDoServidor {
  return { urlDoSupabase: URL, chaveDeServico: CHAVE, chaveAnonima: CHAVE };
}

async function categoriaGarrote(cliente: ClienteDoServidor): Promise<string> {
  const { data, error } = await cliente
    .from('categoria_animal_vigente')
    .select('id')
    .eq('codigo', 'garrote')
    .maybeSingle();
  if (error !== null || data === null) throw new Error(`Contrato D1.2.1: ${error?.message ?? 'sem garrote'}`);
  return data.id;
}

async function criarCadastroDaFazenda(cliente: ClienteDoServidor, fazenda: FazendaDoContrato): Promise<void> {
  await criarCadastro(cliente, {
    cliente: fazenda.cliente,
    fazenda: fazenda.fazenda,
    cpf: fazenda.cpf,
    nome: `Fazenda ${fazenda.cpf}`,
  });
}

async function criarVinculoDoConsultor(
  cliente: ClienteDoServidor,
  fazenda: FazendaDoContrato,
  consultorId: string,
): Promise<void> {
  const { data, error } = await cliente
    .from('vinculo_fazenda')
    .select('id')
    .eq('usuario_id', consultorId)
    .eq('fazenda_id', fazenda.fazenda)
    .maybeSingle();
  if (error !== null) throw new Error(`Contrato D1.2.1: ${error.message}`);
  if (data !== null) return;
  const vinculo = await cliente.from('vinculo_fazenda').insert({
    id: fazenda.vinculo,
    usuario_id: consultorId,
    fazenda_id: fazenda.fazenda,
    papel_vinculo: 'consultor_responsavel',
    origem: 'atribuicao_cliente',
  });
  if (vinculo.error !== null) throw new Error(`Contrato D1.2.1: ${vinculo.error.message}`);
}

async function criarEventoDoLote(
  cliente: ClienteDoServidor,
  fazenda: FazendaDoContrato,
  consultorId: string,
): Promise<void> {
  await criarEvento(cliente, {
    id: fazenda.evento,
    fazendaId: fazenda.fazenda,
    autorId: consultorId,
    tipo: 'lote_criado',
    situacao: 'aceito',
    diaFato: '2026-01-01',
    registradoEm: '2026-01-01T12:00:00.000Z',
    sincronizadoEm: '2026-01-01T12:00:00.000Z',
    origem: 'central',
  });
}

async function criarLoteEComposicao(
  cliente: ClienteDoServidor,
  fazenda: FazendaDoContrato,
  categoriaId: string,
): Promise<void> {
  const lote = await cliente.from('lote').insert({
    id: fazenda.lote,
    fazenda_id: fazenda.fazenda,
    codigo: 'L-0001',
    nome: 'Lote do contrato D1.2.1',
    local_tipo: 'pasto',
    local_id: 'b9e80000-0000-4000-8000-000000000001',
    situacao: 'ativo',
    versao: 1,
    criado_por_evento_id: fazenda.evento,
  });
  if (lote.error !== null) throw new Error(`Contrato D1.2.1: ${lote.error.message}`);
  const composicao = await cliente.from('lote_composicao').insert({
    id: fazenda.composicao,
    fazenda_id: fazenda.fazenda,
    lote_id: fazenda.lote,
    categoria_id: categoriaId,
    sexo: 'macho',
    era: '2025-01-01',
    cabecas: 10,
  });
  if (composicao.error !== null) throw new Error(`Contrato D1.2.1: ${composicao.error.message}`);
}

async function criarLote(
  cliente: ClienteDoServidor,
  fazenda: FazendaDoContrato,
  doLote: { readonly categoriaId: string; readonly consultorId: string },
): Promise<void> {
  await criarEventoDoLote(cliente, fazenda, doLote.consultorId);
  await criarLoteEComposicao(cliente, fazenda, doLote.categoriaId);
}

function contextoDoConsultor(consultor: string) {
  return {
    usuario: { id: consultor, nivelDaSessao: 'aal2' as const },
    log: criarRegistrador(() => undefined, {
      funcao: 'contrato-d121',
      requisicaoId: 'b9e90000-0000-4000-8000-000000000001',
      origem: null,
      versaoApp: null,
      aparelhoId: null,
    }),
  };
}

async function criarPan(salvar: ReturnType<typeof definirSalvarRascunho>, consultor: string): Promise<number> {
  const criado = await salvar.executar(
    { tipo: 'pan', fazendaId: FAZENDA_A.fazenda, ano: ANO, alteracao: { acao: 'criar' } },
    contextoDoConsultor(consultor),
  );
  if (!criado.ok) throw new Error(`Contrato D1.2.1: o PAN não foi criado (${JSON.stringify(criado.erro.erros)})`);
  return criado.valor.revisao;
}

async function preencherMesesDoPan(
  salvar: ReturnType<typeof definirSalvarRascunho>,
  consultor: string,
  revisaoInicial: number,
): Promise<void> {
  let revisao = revisaoInicial;
  for (let mes = 1; mes <= 12; mes += 1) {
    const editado = await salvar.executar(
      {
        tipo: 'pan',
        fazendaId: FAZENDA_A.fazenda,
        ano: ANO,
        alteracao: {
          acao: 'editar_celula',
          revisao,
          categoria: 'garrote',
          mes,
          celula: { tipo: 'sem_suplementacao' },
        },
      },
      contextoDoConsultor(consultor),
    );
    if (!editado.ok) throw new Error(`Contrato D1.2.1: a célula ${String(mes)} não foi editada`);
    revisao = editado.valor.revisao;
  }
}

async function salvarPanQueCobreGarrote(
  salvar: ReturnType<typeof definirSalvarRascunho>,
  consultor: string,
): Promise<void> {
  const revisao = await criarPan(salvar, consultor);
  await preencherMesesDoPan(salvar, consultor, revisao);
}

async function alertasAbertos(cliente: ClienteDoServidor, fazendaId: string): Promise<number> {
  const { data, error } = await cliente
    .from('alerta_da_fazenda')
    .select('id')
    .eq('fazenda_id', fazendaId)
    .eq('tipo', 'categoria_sem_plano_no_pan')
    .eq('situacao', 'aberto');
  assert.equal(error, null);
  return data.length;
}

async function montarFazendasComAlertas(
  cliente: ClienteDoServidor,
  cenario: { readonly consultor: string; readonly categoriaId: string },
  motor: ReturnType<typeof comporMotorDeDerivados>,
): Promise<void> {
  for (const fazenda of [FAZENDA_A, FAZENDA_B]) await criarCadastroDaFazenda(cliente, fazenda);
  for (const fazenda of [FAZENDA_A, FAZENDA_B]) {
    await criarLote(cliente, fazenda, { categoriaId: cenario.categoriaId, consultorId: cenario.consultor });
  }
  await criarVinculoDoConsultor(cliente, FAZENDA_B, cenario.consultor);
  await criarVinculoDoConsultor(cliente, FAZENDA_A, cenario.consultor);
  for (const fazenda of [FAZENDA_A, FAZENDA_B]) {
    const recalculado = await motor.recalcularDerivados({ fazendaId: fazenda.fazenda });
    assert.ok(recalculado.ok);
  }
  assert.equal(await alertasAbertos(cliente, FAZENDA_A.fazenda), 1);
  assert.equal(await alertasAbertos(cliente, FAZENDA_B.fazenda), 1);
}

Deno.test({
  name: 'D1.2.1 · publicar um PAN pela composição de produção fecha o alerta da fazenda do documento',
  ignore: URL === '' || CHAVE === '',
  async fn(t) {
    const ambiente = ambienteDoContrato();
    const cliente = criarClienteDoServidor({ urlDoSupabase: URL, chaveDeServico: CHAVE });
    const categoriaId = await categoriaGarrote(cliente);
    const consultor = await criarUsuario(cliente, {
      email: 'pan-d121@contrato.teste',
      nome: 'Consultor do contrato D1.2.1',
      tipo: 'maxima',
    });
    const motor = comporMotorDeDerivados(ambiente);
    await montarFazendasComAlertas(cliente, { consultor, categoriaId }, motor);

    const servidor = comporDocumentosDoNucleo(ambiente);
    const salvar = definirSalvarRascunho(servidor);
    const publicar = definirPublicarDocumento(servidor);
    await salvarPanQueCobreGarrote(salvar, consultor);

    await t.step('a publicação real fecha o alerta da fazenda A', async () => {
      const publicado = await publicar.executar(
        { tipo: 'pan', fazendaId: FAZENDA_A.fazenda, ano: ANO, versaoEsperada: null },
        contextoDoConsultor(consultor),
      );
      if (!publicado.ok)
        throw new Error(`Contrato D1.2.1: a publicação falhou (${JSON.stringify(publicado.erro.erros)})`);
      assert.equal(await alertasAbertos(cliente, FAZENDA_A.fazenda), 0);
    });

    await t.step('o alerta da fazenda B continua aberto', async () => {
      assert.equal(await alertasAbertos(cliente, FAZENDA_B.fazenda), 1);
    });
  },
});
