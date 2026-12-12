import assert from 'node:assert/strict';
import { AMBIENTE_DO_POSTGREST_FALSO, comPostgrestFalso, type RespostasDoPostgrest } from '../testes/postgrestFalso.ts';
import { lerCapturaDoChamado } from './capturaDoChamadoSupabase.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';

const CHAMADO = '0190f3a2-7c4e-7a10-9b1d-0000000000e9';
const AUTOR = '0190f3a2-7c4e-7a10-9b1d-0000000000c1';
const SUPORTE = '0190f3a2-7c4e-7a10-9b1d-0000000000c2';
const OUTRA_PESSOA = '0190f3a2-7c4e-7a10-9b1d-0000000000c3';
const CAMINHO = `chamado/${CHAMADO}/0190f3a2-7c4e-7a10-9b1d-0000000000a1.jpg`;
const ASSINATURA = `/storage/v1/object/sign/anexos/${CAMINHO}`;

const linhas = (corpo: unknown) => () => Response.json(corpo);
const assinada = () => Response.json({ signedURL: `/object/sign/anexos/${CAMINHO}?token=assinatura-de-teste` });

async function ler(rotas: RespostasDoPostgrest, usuarioId: string) {
  let resultado: unknown;
  let caminhos: ReadonlyArray<string> = [];
  await comPostgrestFalso(rotas, async (url, pedidos) => {
    const cliente = criarClienteDoServidor({ urlDoSupabase: url, ...AMBIENTE_DO_POSTGREST_FALSO });
    resultado = await lerCapturaDoChamado(cliente, { usuarioId, chamadoId: CHAMADO });
    caminhos = pedidos.map(({ caminho }) => caminho);
  });
  return { resultado, caminhos };
}

function urlDe(resultado: unknown): string {
  const valor: unknown = Reflect.get(Object(resultado), 'valor');
  return String(Reflect.get(Object(valor), 'url'));
}

Deno.test('D-999 · a captura do chamado é assinada no servidor para o autor e para o suporte', async (t) => {
  const comCaptura = {
    chamado: linhas([{ autor_id: AUTOR }]),
    anexo: linhas([{ caminho: CAMINHO }]),
    [ASSINATURA]: assinada,
  };

  await t.step('o autor recebe a URL assinada sem consultar o papel', async () => {
    const { resultado, caminhos } = await ler(comCaptura, AUTOR);
    assert.ok(urlDe(resultado).includes(`/storage/v1/object/sign/anexos/${CAMINHO}`));
    assert.equal(caminhos.includes('equipe_maxima'), false);
  });

  await t.step('o suporte ativo recebe a URL assinada do arquivo no bucket', async () => {
    const { resultado, caminhos } = await ler({ ...comCaptura, equipe_maxima: linhas([{ id: 'papel' }]) }, SUPORTE);
    assert.ok(urlDe(resultado).includes('token=assinatura-de-teste'));
    assert.ok(caminhos.includes(ASSINATURA));
  });

  await t.step('quem não é o autor nem o suporte é recusado e nada é assinado', async () => {
    const { resultado, caminhos } = await ler({ ...comCaptura, equipe_maxima: linhas([]) }, OUTRA_PESSOA);
    assert.deepEqual(resultado, { ok: false, erro: { codigo: 'chamado_de_outra_pessoa' } });
    assert.equal(caminhos.includes(ASSINATURA), false);
  });

  await t.step('chamado sem captura devolve url nula; chamado que não existe é recusado', async () => {
    const semCaptura = await ler({ chamado: linhas([{ autor_id: AUTOR }]), anexo: linhas([]) }, AUTOR);
    assert.deepEqual(semCaptura.resultado, { ok: true, valor: { url: null } });
    const inexistente = await ler({ chamado: linhas([]) }, AUTOR);
    assert.deepEqual(inexistente.resultado, { ok: false, erro: { codigo: 'chamado_nao_encontrado' } });
  });
});
