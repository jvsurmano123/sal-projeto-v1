import assert from 'node:assert/strict';
import { criarDependenciasEmMemoria } from '../_compartilhado/testes/dependenciasEmMemoria.ts';
import { montarConvitesEmMemoria, TOKEN_DO_CONVITE } from '../_compartilhado/testes/convitesEmMemoria.ts';
import { FAZENDA_DA_CARTEIRA, type PerfilDeTeste } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { criarManipuladorPublico } from '../_compartilhado/manipuladorPublico.ts';
import { definirAceitarConvite } from './aceitarConvite.ts';

const DONO: PerfilDeTeste = {
  equipeMaxima: [],
  vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA_DA_CARTEIRA, perfil: 'admin', retiros: [] }],
};
const ID = '0190f3a2-7c4e-7a10-9b1d-0000000000e1';

async function montar(email = 'pessoa@fazenda.com') {
  const cenario = montarConvitesEmMemoria(DONO);
  const autor = await cenario.servidor.lerUsuarioParaAutorizar('dono');
  await cenario.servidor.convidar(autor, {
    id: ID,
    email,
    nome: 'Pessoa',
    alvo: { tipo: 'fazenda', fazendaId: FAZENDA_DA_CARTEIRA, perfil: 'vaqueiro', retiros: [] },
  });
  const manipular = criarManipuladorPublico(definirAceitarConvite(cenario.servidor), criarDependenciasEmMemoria());
  const chamar = async (corpo: unknown) => {
    const resposta = await manipular(
      new Request('http://local/aceitar-convite', { method: 'POST', body: JSON.stringify(corpo) }),
    );
    const json: unknown = await resposta.json();
    return { status: resposta.status, corpo: json };
  };
  return { ...cenario, chamar };
}

Deno.test('aceitar-convite abre e aceita sem sessão, pelo token', async (t) => {
  await t.step('abrir mostra quem convidou e o e-mail mascarado', async () => {
    const { chamar } = await montar();
    const { status, corpo } = await chamar({ tipo: 'abrir', token: TOKEN_DO_CONVITE });
    assert.equal(status, 200);
    assert.deepEqual(corpo, {
      ok: true,
      dados: {
        quemConvidou: 'dono',
        lugar: 'Fazenda',
        alvo: { tipo: 'fazenda', fazendaId: FAZENDA_DA_CARTEIRA, perfil: 'vaqueiro', retiros: [] },
        nomesDosRetiros: [],
        emailMascarado: 'p•••••@fazenda.com',
        expiraEm: '2027-01-17T16:00:00.000Z',
      },
    });
  });

  await t.step('aceitar cria a conta e o vínculo; o segundo uso é recusado', async () => {
    const { chamar, convites } = await montar();
    const pedido = { tipo: 'aceitar', token: TOKEN_DO_CONVITE, nome: 'Pessoa', senha: 'senha-forte' };
    assert.deepEqual((await chamar(pedido)).corpo, { ok: true, dados: { email: 'pessoa@fazenda.com' } });
    assert.equal(convites.aceites.length, 1);
    assert.deepEqual((await chamar(pedido)).corpo, { ok: false, erros: [{ codigo: 'convite_usado' }] });
  });

  await t.step('token fora do formato é 400; token desconhecido é 422', async () => {
    const { chamar } = await montar();
    assert.equal((await chamar({ tipo: 'abrir', token: 'curto' })).status, 400);
    const outro = TOKEN_DO_CONVITE.replace('A', 'B');
    assert.deepEqual((await chamar({ tipo: 'abrir', token: outro })).corpo, {
      ok: false,
      erros: [{ codigo: 'convite_invalido' }],
    });
  });

  await t.step('D-947 · e-mail que já tem conta entra com a senha e só vincula', async () => {
    const { chamar, convites } = await montar('ja@tem.com');
    const { status, corpo } = await chamar({
      tipo: 'aceitar',
      token: TOKEN_DO_CONVITE,
      nome: 'P',
      senha: 'senha-forte',
    });
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { email: 'ja@tem.com' } });
    assert.deepEqual(convites.aceites, [{ conviteId: ID, usuarioId: 'conta-ja@tem.com', nome: 'P' }]);
  });

  await t.step('só POST', async () => {
    const { servidor } = await montar();
    const manipular = criarManipuladorPublico(definirAceitarConvite(servidor), criarDependenciasEmMemoria());
    assert.equal((await manipular(new Request('http://local/aceitar-convite'))).status, 405);
  });
});
