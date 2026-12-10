import assert from 'node:assert/strict';
import type { ConteudoDoFechamento } from '@central/contratos';
import { falha, paraDiaDaFazenda, type DiaDaFazenda } from '@central/dominio';
import { criarClienteDoServidor } from '../_compartilhado/adaptadores/clienteDoServidor.ts';
import { comporFechamento } from '../_compartilhado/composicao.ts';
import type { ServidorDoFechamento } from '../_compartilhado/fechamento.ts';
import { criarRegistrador, type LinhaDeLog } from '../_compartilhado/log.ts';
import { definirPublicarFechamento } from './publicarFechamento.ts';

const URL = Deno.env.get('SUPABASE_URL') ?? '';
const CHAVE_ANONIMA = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const CHAVE_DE_SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const PREFIXO = 'fechamento-integracao';

type Cliente = ReturnType<typeof criarClienteDoServidor>;

type Fixture = {
  readonly fazendaId: string;
  readonly consultorId: string;
  readonly acaoId: string;
};

type ContextoDaPublicacao = {
  readonly cliente: Cliente;
  readonly servidor: ServidorDoFechamento;
  readonly fixture: Fixture;
};

function hexAleatorio(quantidade: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(quantidade));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function digitosAleatorios(quantidade: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(quantidade));
  return Array.from(bytes, (byte) => String(byte % 10)).join('');
}

const SUFIXO = hexAleatorio(4);
const BASE_DOS_IDS = `${hexAleatorio(8)}-0000-4000-8000`;
const CNPJ = digitosAleatorios(14);
const SENHA = hexAleatorio(24);

let contador = 0;

function novoId(): string {
  contador += 1;
  return `${BASE_DOS_IDS}-${String(contador).padStart(12, '0')}`;
}

function exigir(erro: { readonly message: string } | null): void {
  if (erro !== null) throw new Error(`Integração do fechamento: ${erro.message}`);
}

async function criarConsultor(cliente: Cliente): Promise<string> {
  const email = `${PREFIXO}-${SUFIXO}@contrato.teste`;
  const { data, error } = await cliente.auth.admin.createUser({ email, password: SENHA, email_confirm: true });
  exigir(error);
  if (data.user === null) throw new Error('Integração do fechamento: a conta não voltou');
  const { error: erroDoUsuario } = await cliente
    .from('usuario')
    .insert({ id: data.user.id, nome: 'Consultor do fechamento', email, tipo: 'maxima', ativo: true });
  exigir(erroDoUsuario);
  return data.user.id;
}

async function criarAcaoVencida(cliente: Cliente, fazendaId: string, autorId: string): Promise<string> {
  const acaoId = novoId();
  const { error } = await cliente.from('acao_do_plano').insert({
    id: acaoId,
    fazenda_id: fazendaId,
    versao: 1,
    titulo: 'Ação vencida do contrato',
    detalhe: 'Integração do fechamento',
    area: 'gestao',
    prioridade: 'media',
    origem: 'avulsa',
    prazo: '2020-01-01',
    responsavel_id: autorId,
    situacao: 'aberta',
    criada_por: autorId,
  });
  exigir(error);
  return acaoId;
}

async function criarCadastro(cliente: Cliente, consultorId: string): Promise<string> {
  const clienteId = novoId();
  const fazendaId = novoId();
  const { error: erroDoCliente } = await cliente
    .from('cliente')
    .insert({ id: clienteId, nome: 'Cliente do fechamento', cpf_cnpj: CNPJ, tipo_pessoa: 'juridica' });
  exigir(erroDoCliente);
  const { error: erroDaFazenda } = await cliente.from('fazenda').insert({
    id: fazendaId,
    cliente_id: clienteId,
    nome: 'Fazenda do fechamento',
    municipio: 'Cáceres',
    uf: 'MT',
    fuso: 'America/Cuiaba',
  });
  exigir(erroDaFazenda);
  const { error: erroDoVinculo } = await cliente.from('vinculo_fazenda').insert({
    id: novoId(),
    usuario_id: consultorId,
    fazenda_id: fazendaId,
    papel_vinculo: 'consultor_responsavel',
    origem: 'atribuicao_cliente',
  });
  exigir(erroDoVinculo);
  return fazendaId;
}

async function criarFixture(cliente: Cliente): Promise<Fixture> {
  const consultorId = await criarConsultor(cliente);
  const fazendaId = await criarCadastro(cliente, consultorId);
  const acaoId = await criarAcaoVencida(cliente, fazendaId, consultorId);
  return { fazendaId, consultorId, acaoId };
}

function mesAnterior(dia: DiaDaFazenda, meses: number): { readonly ano: number; readonly mes: number } {
  const ano = Number(dia.slice(0, 4));
  const mes = Number(dia.slice(5, 7)) - meses;
  return mes >= 1 ? { ano, mes } : { ano: ano - 1, mes: mes + 12 };
}

function conteudoDoMes(ano: number, mes: number): ConteudoDoFechamento {
  return {
    ano,
    mes,
    comentario: null,
    distribuidoKg: 0,
    completo: 'sim',
    situacaoDoTotal: 'ok',
    origemDoCustoDoTotal: 'sem_base',
    categorias: [],
    sugestao: null,
  };
}

function criarLog(linhas: LinhaDeLog[]) {
  return criarRegistrador((linha) => linhas.push(linha), {
    funcao: 'publicar-fechamento',
    requisicaoId: 'integracao-do-fechamento',
    origem: null,
    versaoApp: null,
    aparelhoId: null,
  });
}

async function conferirAlertaDaAcao(cliente: Cliente, fixture: Fixture): Promise<void> {
  const alertas = await cliente
    .from('alerta_da_fazenda')
    .select('id, tipo, origem_id, situacao')
    .eq('fazenda_id', fixture.fazendaId)
    .eq('tipo', 'acao_vencida');
  assert.equal(alertas.error, null);
  const vencida = alertas.data.find((alerta) => alerta.origem_id === fixture.acaoId);
  assert.ok(vencida !== undefined, 'o alerta da ação vencida não foi aberto');
  assert.notEqual(vencida.situacao, 'fechado');
}

async function publicarMesPassado(contexto: ContextoDaPublicacao, mes: { readonly ano: number; readonly mes: number }) {
  const linhas: LinhaDeLog[] = [];
  return definirPublicarFechamento(contexto.servidor).executar(
    {
      fazendaId: contexto.fixture.fazendaId,
      ano: mes.ano,
      mes: mes.mes,
      comentario: 'Fechamento do contrato',
      conteudo: conteudoDoMes(mes.ano, mes.mes),
    },
    { usuario: { id: contexto.fixture.consultorId, nivelDaSessao: 'aal2' }, log: criarLog(linhas) },
  );
}

async function verificarPublicacaoDoMesPassado(
  contexto: ContextoDaPublicacao,
  mes: { readonly ano: number; readonly mes: number },
) {
  const resultado = await publicarMesPassado(contexto, mes);
  assert.ok(resultado.ok, 'a publicação do fechamento falhou');
  assert.equal(resultado.valor.recalculo, 'ok');
  assert.equal(resultado.valor.versao, 1);
  await conferirAlertaDaAcao(contexto.cliente, contexto.fixture);
}

async function verificarRecalculoQueFalha(
  contexto: ContextoDaPublicacao,
  mes: { readonly ano: number; readonly mes: number },
) {
  const linhas: LinhaDeLog[] = [];
  const servidorQueFalha: ServidorDoFechamento = {
    ...contexto.servidor,
    recalcularDerivados: () => Promise.resolve(falha({ codigo: 'falha_no_servidor' })),
  };
  const resultado = await definirPublicarFechamento(servidorQueFalha).executar(
    {
      fazendaId: contexto.fixture.fazendaId,
      ano: mes.ano,
      mes: mes.mes,
      comentario: 'Fechamento do recálculo que falha',
      conteudo: conteudoDoMes(mes.ano, mes.mes),
    },
    { usuario: { id: contexto.fixture.consultorId, nivelDaSessao: 'aal2' }, log: criarLog(linhas) },
  );

  assert.ok(resultado.ok, 'a publicação do fechamento falhou no caso do recálculo');
  assert.equal(resultado.valor.recalculo, 'falhou');
  assert.ok(
    linhas.some((linha) => linha.nivel === 'aviso' && linha.mensagem.includes('recálculo')),
    'o log não registrou o recálculo que falhou',
  );
}

Deno.test({
  name: 'D-307 · D-993 · publicar-fechamento grava o fechamento e abre o alerta do motor',
  ignore: URL === '' || CHAVE_DE_SERVICO === '',
  async fn(t) {
    const cliente = criarClienteDoServidor({ urlDoSupabase: URL, chaveDeServico: CHAVE_DE_SERVICO });
    const fixture = await criarFixture(cliente);
    const servidor = comporFechamento({
      urlDoSupabase: URL,
      chaveAnonima: CHAVE_ANONIMA,
      chaveDeServico: CHAVE_DE_SERVICO,
    });
    const fazenda = await servidor.lerFazenda(fixture.fazendaId);
    assert.ok(fazenda !== undefined, 'a fazenda do contrato não foi lida');
    const hoje = paraDiaDaFazenda(servidor.relogio.agora(), fazenda.fuso);
    const contexto: ContextoDaPublicacao = { cliente, servidor, fixture };

    await t.step('o consultor publica o mês passado e o motor abre o alerta', () =>
      verificarPublicacaoDoMesPassado(contexto, mesAnterior(hoje, 1)),
    );
    await t.step('o recálculo que falha não derruba o fechamento e vai para o log', () =>
      verificarRecalculoQueFalha(contexto, mesAnterior(hoje, 2)),
    );
  },
});
