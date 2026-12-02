import assert from 'node:assert/strict';
import { criarRegistrador, type CamposDaRequisicao, type LinhaDeLog } from './log.ts';

const CAMPOS_DA_REQUISICAO: CamposDaRequisicao = {
  funcao: 'publicar-documento',
  requisicaoId: 'requisicao-1',
  origem: 'app',
  versaoApp: '1.4.0',
  aparelhoId: 'aparelho-7',
};

const CAMPOS_DE_ENG_150 = [
  'nivel',
  'mensagem',
  'funcao',
  'requisicao_id',
  'usuario_id',
  'fazenda_id',
  'evento_id',
  'origem',
  'versao_app',
  'aparelho_id',
  'duracao_ms',
];

function registradorDeTeste() {
  const linhas: LinhaDeLog[] = [];
  const log = criarRegistrador((linha) => linhas.push(linha), CAMPOS_DA_REQUISICAO);
  return { linhas, log };
}

Deno.test('ENG-150 · log estruturado em JSON, uma linha por acontecimento', async (t) => {
  await t.step('toda linha tem os campos de ENG-150, com null quando o dado não existe', () => {
    const { linhas, log } = registradorDeTeste();

    log.informar('requisição atendida');

    assert.deepEqual(linhas, [
      {
        nivel: 'info',
        mensagem: 'requisição atendida',
        funcao: 'publicar-documento',
        requisicao_id: 'requisicao-1',
        usuario_id: null,
        fazenda_id: null,
        evento_id: null,
        origem: 'app',
        versao_app: '1.4.0',
        aparelho_id: 'aparelho-7',
        duracao_ms: null,
        status: null,
        erro_tipo: null,
      },
    ]);
    for (const campo of CAMPOS_DE_ENG_150) assert.ok(Object.hasOwn(linhas[0] ?? {}, campo), campo);
  });

  await t.step('os quatro níveis em pt-BR: debug, info, aviso e erro', () => {
    const { linhas, log } = registradorDeTeste();

    log.depurar('d');
    log.informar('i');
    log.avisar('a');
    log.relatarErro('e', { erroTipo: 'TypeError', status: 500, duracaoMs: 12 });

    assert.deepEqual(
      linhas.map(({ nivel }) => nivel),
      ['debug', 'info', 'aviso', 'erro'],
    );
    assert.deepEqual([linhas[3]?.erro_tipo, linhas[3]?.status, linhas[3]?.duracao_ms], ['TypeError', 500, 12]);
  });

  await t.step('com() acrescenta usuário, fazenda e evento sem mudar o registrador original', () => {
    const { linhas, log } = registradorDeTeste();

    const doUsuario = log.com({ usuarioId: 'usuario-1' });
    doUsuario.com({ fazendaId: 'fazenda-1', eventoId: 'evento-1' }).informar('evento gravado');
    log.informar('sem ids');

    assert.deepEqual(
      linhas.map(({ usuario_id, fazenda_id, evento_id }) => [usuario_id, fazenda_id, evento_id]),
      [
        ['usuario-1', 'fazenda-1', 'evento-1'],
        [null, null, null],
      ],
    );
  });

  await t.step('cada linha vira um JSON de uma linha só', () => {
    const { linhas, log } = registradorDeTeste();

    log.informar('mensagem com\nquebra de linha');

    const texto = JSON.stringify(linhas[0]);
    assert.equal(texto.includes('\n'), false);
    assert.deepEqual(JSON.parse(texto), linhas[0]);
  });
});
