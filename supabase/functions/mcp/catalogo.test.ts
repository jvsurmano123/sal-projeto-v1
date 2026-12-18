import assert from 'node:assert/strict';
import { sucesso, type UsuarioParaAutorizar } from '@central/dominio';
import { FUNCOES_FORA_DO_MCP } from './foraDoMcp.ts';
import { FUNCOES_DO_MCP } from './funcoesDoMcp.ts';
import { semPreviaEmPdf } from './semPreviaEmPdf.ts';
import { z } from 'zod';
import { criarRegistrador } from '../_compartilhado/log.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';

const FAZENDA = '0190f3a2-7c4e-7a10-9b1d-0000000000fa';

async function pastasDasFuncoes(): Promise<ReadonlyArray<string>> {
  const nomes: string[] = [];
  for await (const entrada of Deno.readDir(new URL('..', import.meta.url))) {
    if (!entrada.isDirectory || entrada.name.startsWith('_') || entrada.name === 'mcp') continue;
    try {
      await Deno.stat(new URL(`../${entrada.name}/index.ts`, import.meta.url));
      nomes.push(entrada.name);
    } catch {
      continue;
    }
  }
  return nomes.sort();
}

function pessoa(parcial: Partial<UsuarioParaAutorizar>): UsuarioParaAutorizar {
  return { id: 'pessoa', vinculos: [], equipeMaxima: [], ...parcial };
}

const VAQUEIRO = pessoa({
  vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil: 'vaqueiro', retiros: [] }],
});
const DONO = pessoa({ vinculos: [{ papel: 'dono_cliente', fazendaId: FAZENDA }] });
const CONSULTOR = pessoa({
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: FAZENDA }],
  equipeMaxima: ['consultor'],
});
const GESTOR = pessoa({ equipeMaxima: ['gestor'] });
const DIRETORIA_TECNICA = pessoa({ equipeMaxima: ['diretoria_tecnica'] });
const SUPORTE = pessoa({ equipeMaxima: ['suporte'] });

function visiveis(autor: UsuarioParaAutorizar): ReadonlyArray<string> {
  return FUNCOES_DO_MCP.filter((ferramenta) => ferramenta.visivel(autor)).map((ferramenta) => ferramenta.nome);
}

Deno.test('ADR 0011 · toda Edge Function está no MCP ou na lista de fora, com o motivo', async () => {
  const noMcp = new Set(FUNCOES_DO_MCP.map((ferramenta) => ferramenta.nome.replace(/_/g, '-')));
  const fora = new Set(Object.keys(FUNCOES_FORA_DO_MCP));
  const semLugar = (await pastasDasFuncoes()).filter((pasta) => !noMcp.has(pasta) && !fora.has(pasta));
  assert.deepEqual(semLugar, []);
  assert.deepEqual(
    [...noMcp].filter((pasta) => fora.has(pasta)),
    [],
  );
  assert.equal(noMcp.size, FUNCOES_DO_MCP.length);
});

Deno.test('ENG-179 · credencial, aparelho e LGPD ficam fora do MCP', () => {
  for (const pasta of [
    'aceitar-convite',
    'primeiro-acesso',
    'gerar-nova-senha-provisoria',
    'criar-pessoa-sem-email',
    'registrar-aparelho',
    'atender-pedido-lgpd',
  ]) {
    assert.ok(pasta in FUNCOES_FORA_DO_MCP, pasta);
  }
});

Deno.test('D-1046 · cada nível vê as ferramentas do seu trabalho', async (t) => {
  await t.step('vaqueiro: lança no campo e registra chuva; não publica nem mexe na equipe', () => {
    const lista = visiveis(VAQUEIRO);
    for (const nome of ['registrar_eventos', 'registrar_chuva', 'registrar_vedacao', 'abrir_chamado']) {
      assert.ok(lista.includes(nome), nome);
    }
    for (const nome of ['publicar_documento', 'gerir_equipe_fazenda', 'gerir_equipe_maxima', 'responder_aprovacao']) {
      assert.ok(!lista.includes(nome), nome);
    }
  });

  await t.step('dono: aprova, cuida da equipe e da configuração da fazenda', () => {
    const lista = visiveis(DONO);
    for (const nome of [
      'responder_aprovacao',
      'gerir_equipe_fazenda',
      'salvar_configuracao_fazenda',
      'gerir_convite',
    ]) {
      assert.ok(lista.includes(nome), nome);
    }
    assert.ok(!lista.includes('publicar_padrao'));
  });

  await t.step('consultor: faz a rotina técnica; não gere a equipe Máxima nem os padrões', () => {
    const lista = visiveis(CONSULTOR);
    for (const nome of ['publicar_documento', 'registrar_visita', 'entregar_documento', 'registrar_despesa']) {
      assert.ok(lista.includes(nome), nome);
    }
    for (const nome of ['gerir_equipe_maxima', 'decidir_despesa', 'publicar_padrao', 'responder_chamado']) {
      assert.ok(!lista.includes(nome), nome);
    }
  });

  await t.step('gestor: equipe, carteira, contratos e despesas da região', () => {
    const lista = visiveis(GESTOR);
    for (const nome of ['gerir_equipe_maxima', 'distribuir_carteira', 'gerir_contrato', 'decidir_despesa']) {
      assert.ok(lista.includes(nome), nome);
    }
    assert.ok(!lista.includes('gerir_regiao'));
  });

  await t.step('diretoria técnica: padrões de manejo e forrageiras', () => {
    const lista = visiveis(DIRETORIA_TECNICA);
    for (const nome of ['publicar_padrao', 'publicar_forrageiras', 'gerir_regiao'])
      assert.ok(lista.includes(nome), nome);
  });

  await t.step('suporte: responde chamados e não vê a rotina técnica', () => {
    const lista = visiveis(SUPORTE);
    assert.ok(lista.includes('responder_chamado'));
    assert.ok(!lista.includes('publicar_documento'));
  });
});

Deno.test('a entrega pelo agente recusa a prévia em PDF e segue no modo de entrega', async () => {
  const chamadas: string[] = [];
  const definicao: DefinicaoDaFuncao<{ readonly modo: string }, { readonly feito: true }> = {
    nome: 'entregar-documento',
    entrada: z.strictObject({ modo: z.string() }),
    executar: (entrada) => {
      chamadas.push(entrada.modo);
      return Promise.resolve(sucesso({ feito: true }));
    },
  };
  const filtrada = semPreviaEmPdf(definicao);
  const campos = { funcao: 'mcp', requisicaoId: 'r', origem: null, versaoApp: null, aparelhoId: null };
  const contexto = {
    usuario: { id: 'pessoa', nivelDaSessao: 'aal1' as const },
    log: criarRegistrador(() => undefined, campos),
  };
  const previa = await filtrada.executar({ modo: 'previa' }, contexto);
  assert.equal(previa.ok, false);
  assert.equal(previa.erro.erros[0].codigo, 'previa_so_no_app');
  assert.deepEqual(await filtrada.executar({ modo: 'entregar' }, contexto), { ok: true, valor: { feito: true } });
  assert.deepEqual(chamadas, ['entregar']);
});
