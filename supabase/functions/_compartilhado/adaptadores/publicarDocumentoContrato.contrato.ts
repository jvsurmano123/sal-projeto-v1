import assert from 'node:assert/strict';
import type { ErroDoRecalculo } from '@central/aplicacao';
import { falha } from '@central/dominio';
import { definirPublicarDocumento } from '../../publicar-documento/publicarDocumento.ts';
import { definirSalvarRascunho } from '../../salvar-rascunho/salvarRascunho.ts';
import {
  CONSULTOR_RESPONSAVEL,
  FAZENDA,
  RECOMENDACAO_DA_LOTACAO,
  chamarFuncao,
  montarServidorDosDocumentosEmMemoria,
} from '../testes/documentosEmMemoria.ts';
import { comporMotorDeDerivados } from './motorDeDerivadosDoServidor.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { AGORA_DO_MOTOR_CONTRATO } from './motorDeDerivadosSupabase.cenario.ts';
import { criarCadastro, criarEvento, criarPerfilNaFazenda, criarUsuario } from './motorDeDerivadosSupabase.fixtures.ts';

const URL = Deno.env.get('SUPABASE_URL') ?? '';
const CHAVE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const RELOGIO = { agora: () => AGORA_DO_MOTOR_CONTRATO };

const PUBLICACAO = {
  cliente: 'b9d00000-0000-4000-8000-000000000001',
  fazenda: 'b9d10000-0000-4000-8000-000000000001',
  evento: 'b9d20000-0000-4000-8000-000000000001',
} as const;

const LOTACAO = {
  tipo: 'carga_suporte',
  fazendaId: FAZENDA,
  revisao: 0,
  epoca: 'seca',
  recomendacao: RECOMENDACAO_DA_LOTACAO,
};
const PUBLICAR_LOTACAO = { tipo: 'carga_suporte', fazendaId: FAZENDA, versaoEsperada: null };

async function criarFazendaDaPublicacao(cliente: ReturnType<typeof criarClienteDoServidor>): Promise<void> {
  await criarCadastro(cliente, {
    cliente: PUBLICACAO.cliente,
    fazenda: PUBLICACAO.fazenda,
    cpf: '10000000021',
    nome: 'Fazenda da publicação',
  });
  const autor = await criarUsuario(cliente, {
    email: 'publicacao@contrato.teste',
    nome: 'Autor da publicação',
  });
  await criarPerfilNaFazenda(cliente, {
    id: 'b9d30000-0000-4000-8000-000000000001',
    usuarioId: autor,
    fazendaId: PUBLICACAO.fazenda,
  });
  await criarEvento(cliente, {
    id: PUBLICACAO.evento,
    fazendaId: PUBLICACAO.fazenda,
    autorId: autor,
    tipo: 'distribuicao',
    situacao: 'aceito',
    diaFato: '2026-11-01',
    registradoEm: '2026-11-01T12:00:00.000Z',
    sincronizadoEm: '2026-11-01T12:00:00.000Z',
    origem: 'app_campo',
  });
}

async function conferirPublicacao(
  cliente: ReturnType<typeof criarClienteDoServidor>,
  t: Deno.TestContext,
): Promise<void> {
  const motor = comporMotorDeDerivados({ urlDoSupabase: URL, chaveDeServico: CHAVE }, RELOGIO);
  await criarFazendaDaPublicacao(cliente);
  const cenario = montarServidorDosDocumentosEmMemoria(CONSULTOR_RESPONSAVEL);
  const servidor = {
    ...cenario.servidor,
    recalcularDerivados: () => motor.recalcularDerivados({ fazendaId: PUBLICACAO.fazenda }),
  };
  const salvar = definirSalvarRascunho(servidor);
  assert.equal((await chamarFuncao(salvar, LOTACAO)).status, 200);
  const publicar = definirPublicarDocumento(servidor);
  await t.step('a publicação responde sucesso e o recálculo abre o alerta no banco', async () => {
    assert.equal((await chamarFuncao(publicar, PUBLICAR_LOTACAO)).status, 200);
    const alertas = await cliente
      .from('alerta_da_fazenda')
      .select('id')
      .eq('fazenda_id', PUBLICACAO.fazenda)
      .eq('tipo', 'fazenda_sem_lancamentos');
    assert.equal(alertas.error, null);
    assert.equal(alertas.data.length, 1);
  });
}

async function conferirFalha(t: Deno.TestContext): Promise<void> {
  const cenario = montarServidorDosDocumentosEmMemoria(CONSULTOR_RESPONSAVEL);
  const servidor = {
    ...cenario.servidor,
    recalcularDerivados: () => Promise.resolve(falha<ErroDoRecalculo>({ codigo: 'sem_conexao' })),
  };
  assert.equal((await chamarFuncao(definirSalvarRascunho(servidor), LOTACAO)).status, 200);
  const publicar = definirPublicarDocumento(servidor);
  await t.step('se o recálculo falhar, a publicação responde sucesso e o log registra a falha', async () => {
    const publicado = await chamarFuncao(publicar, PUBLICAR_LOTACAO);
    assert.equal(publicado.status, 200);
    assert.ok(
      publicado.linhas.some(
        (linha) => linha.nivel === 'aviso' && linha.mensagem.includes('recálculo dos derivados falhou'),
      ),
    );
  });
}

Deno.test({
  name: 'D1.2 · publicar um documento dispara o recálculo real no banco local',
  ignore: URL === '' || CHAVE === '',
  async fn(t) {
    const cliente = criarClienteDoServidor({ urlDoSupabase: URL, chaveDeServico: CHAVE });
    await conferirPublicacao(cliente, t);
    await conferirFalha(t);
  },
});
