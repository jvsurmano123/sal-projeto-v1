import assert from 'node:assert/strict';
import { itemComMedida, type ConteudoDoRoteiroDeVisita, type MedidaDoItem } from '@central/dominio';
import { AMBIENTE_DO_POSTGREST_FALSO, comPostgrestFalso } from '../testes/postgrestFalso.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarRepositorioDosPadroesDocumentaisSupabase } from './repositorioDosPadroesDocumentaisSupabase.ts';

const AUTOR = '0190f3a2-7c4e-7a10-9b1d-2f3c4d5e6f70';

function roteiroCom(medida: MedidaDoItem | null): ConteudoDoRoteiroDeVisita {
  const pergunta = {
    id: 'altura',
    pergunta: 'Altura do pasto',
    tipo: '',
    detalheDoTipo: '',
    marca: '',
    sugereAcao: 'sim',
    fotoObrigatoria: 'nao',
    recomendacaoLigada: '',
  } as const;
  return {
    tipo: 'roteiro_visita',
    tiposDeResposta: [],
    secoes: [{ id: 'pasto', titulo: 'Pasto', itens: [itemComMedida(pergunta, medida)] }],
  };
}

Deno.test('SAA-267 · placar 7 · a medida do roteiro vai e volta do banco sem perda', async (t) => {
  const casos: ReadonlyArray<MedidaDoItem | null> = [
    null,
    { forma: 'por_pasto', unidade: 'cm', alvo: { sentido: 'minimo', valor: 22.5 } },
    { forma: 'escala', unidade: '', alvo: { sentido: 'maximo', valor: 2 } },
    { forma: 'numero', unidade: '', alvo: null },
  ];
  for (const medida of casos) {
    await t.step(JSON.stringify(medida), async () => {
      const conteudo = roteiroCom(medida);
      const respostas = {
        'rpc/salvar_rascunho_do_padrao': () => Response.json({}),
        padrao_versao: () => Response.json([]),
        padrao_rascunho: () => Response.json([{ conteudo, baseado_na: null }]),
      };
      await comPostgrestFalso(respostas, async (url, pedidos) => {
        const cliente = criarClienteDoServidor({ urlDoSupabase: url, ...AMBIENTE_DO_POSTGREST_FALSO });
        const repositorio = criarRepositorioDosPadroesDocumentaisSupabase(cliente, AUTOR);
        const documento = { versoes: [], rascunho: { conteudo, baseadoNa: null } };

        assert.ok((await repositorio.salvar('roteiro_visita', documento)).ok);
        assert.deepEqual(pedidos[0]?.corpo, { p_tipo: 'roteiro_visita', p_conteudo: conteudo, p_autor_id: AUTOR });
        assert.deepEqual(await repositorio.ler('roteiro_visita'), { ok: true, valor: documento });
      });
    });
  }
});
