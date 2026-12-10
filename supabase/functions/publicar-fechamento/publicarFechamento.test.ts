import assert from 'node:assert/strict';
import { falha, sucesso, type UsuarioParaAutorizar } from '@central/dominio';
import { fusoDeTeste, instanteDeTeste } from '@central/dominio/testes';
import type { ServidorDoFechamento } from '../_compartilhado/fechamento.ts';
import { chamarFuncao } from '../_compartilhado/testes/documentosEmMemoria.ts';
import { USUARIO_DE_TESTE } from '../_compartilhado/testes/dependenciasEmMemoria.ts';
import { definirPublicarFechamento } from './publicarFechamento.ts';

const FAZENDA = 'f1111111-1111-4111-8111-111111111111';

const CONSULTOR: UsuarioParaAutorizar = {
  id: USUARIO_DE_TESTE.id,
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: FAZENDA }],
  equipeMaxima: ['consultor'],
};

const ADMIN: UsuarioParaAutorizar = {
  id: USUARIO_DE_TESTE.id,
  vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil: 'admin', retiros: [] }],
  equipeMaxima: [],
};

const CONTEUDO = {
  ano: 2026,
  mes: 11,
  comentario: null,
  distribuidoKg: 300,
  completo: 'sim',
  situacaoDoTotal: 'ok',
  origemDoCustoDoTotal: 'real',
  categorias: [
    {
      id: 'vaca_com_cria',
      nome: 'Vaca com cria',
      suplemento: 'Mineral 80',
      cabecas: 60,
      alvoGramas: 100,
      realGramas: 100,
      toleranciaPct: 20,
      custoRealCabDia: 0.4,
      custoPlanejadoCabDia: 0.28,
      origemDoCusto: 'real',
      situacao: 'ok',
      lotes: [{ id: 'L-0001', nome: 'Vacas', cabecas: 60, cocho: 'cocho do lote', realGramas: 100, alvoGramas: 100 }],
    },
  ],
  sugestao: null,
};

function montar({
  perfil = CONSULTOR,
  recalculo = 'ok',
}: { readonly perfil?: UsuarioParaAutorizar; readonly recalculo?: 'ok' | 'falhou' } = {}) {
  const publicados: number[] = [];
  const servidor: ServidorDoFechamento = {
    lerUsuarioParaAutorizar: () => Promise.resolve(perfil),
    lerFazenda: () => Promise.resolve({ id: FAZENDA, fuso: fusoDeTeste('America/Cuiaba') }),
    relogio: { agora: () => instanteDeTeste('2026-12-10T12:00:00Z') },
    fechamentos: {
      publicar: () => {
        publicados.push(1);
        return Promise.resolve(sucesso({ versao: publicados.length, vigenteDesde: '2026-11-30' }));
      },
    },
    recalcularDerivados: () =>
      Promise.resolve(
        recalculo === 'ok'
          ? sucesso({ fazendaId: FAZENDA, alertasAbertos: 0, alertasFechados: 0, fatosRegistrados: 0 })
          : falha({ codigo: 'falha_no_servidor' }),
      ),
  };
  return { publicados, publicarFechamento: definirPublicarFechamento(servidor) };
}

Deno.test('D-086 · D-307 · D-993 · publicar-fechamento publica e recalcula os derivados', async (t) => {
  await t.step('o consultor publica novembro e o recálculo roda na hora', async () => {
    const { publicados, publicarFechamento } = montar();

    const { status, corpo } = await chamarFuncao(publicarFechamento, {
      fazendaId: FAZENDA,
      ano: 2026,
      mes: 11,
      comentario: 'Novembro fechado',
      conteudo: CONTEUDO,
    });

    assert.equal(status, 200);
    assert.deepEqual(corpo, {
      ok: true,
      dados: { versao: 1, vigenteDesde: '2026-11-30', recalculo: 'ok' },
    });
    assert.deepEqual(publicados, [1]);
  });

  await t.step('D-993 · o recálculo que falha não derruba o fechamento e vai para o log', async () => {
    const { publicarFechamento } = montar({ recalculo: 'falhou' });

    const { status, corpo, linhas } = await chamarFuncao(publicarFechamento, {
      fazendaId: FAZENDA,
      ano: 2026,
      mes: 11,
      comentario: null,
      conteudo: CONTEUDO,
    });

    assert.equal(status, 200);
    assert.deepEqual(corpo, {
      ok: true,
      dados: { versao: 1, vigenteDesde: '2026-11-30', recalculo: 'falhou' },
    });
    assert.ok(linhas.some((linha) => linha.nivel === 'aviso' && linha.mensagem.includes('recálculo')));
  });

  await t.step('D-307 · mês no futuro é recusado como regra', async () => {
    const { publicarFechamento } = montar();

    const { status, corpo } = await chamarFuncao(publicarFechamento, {
      fazendaId: FAZENDA,
      ano: 2027,
      mes: 1,
      comentario: null,
      conteudo: { ...CONTEUDO, ano: 2027, mes: 1 },
    });

    assert.equal(status, 422);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'mes_no_futuro' }] });
  });

  await t.step('D-307 · o admin da fazenda não publica o fechamento: 403', async () => {
    const { publicados, publicarFechamento } = montar({ perfil: ADMIN });

    const { status, corpo } = await chamarFuncao(publicarFechamento, {
      fazendaId: FAZENDA,
      ano: 2026,
      mes: 11,
      comentario: null,
      conteudo: CONTEUDO,
    });

    assert.equal(status, 403);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'acao_fora_do_perfil' }] });
    assert.deepEqual(publicados, []);
  });
});
