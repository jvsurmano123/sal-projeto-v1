import { paraInstante, type UsuarioParaAutorizar } from '@central/dominio';
import { describe, expect, it } from 'vitest';
import {
  criarCofreEmMemoria,
  criarContasEmMemoria,
  criarRepositorioDeConvitesEmMemoria,
  resumoEmMemoria,
} from '../../testes/acessoEmMemoria.ts';
import { criarRelogioEmMemoria } from '../../testes/emMemoria.ts';
import { criarAbrirConvite, criarAceitarConvite, criarConvidarPessoa, criarRevogarConvite } from './convites.ts';

const FAZENDA = 'fazenda-1';
const DONO: UsuarioParaAutorizar = {
  id: 'dono',
  equipeMaxima: [],
  vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil: 'admin', retiros: [] }],
};
const PEDIDO = {
  id: 'c1',
  email: 'Pessoa@Fazenda.com',
  nome: 'Pessoa',
  alvo: { tipo: 'fazenda', fazendaId: FAZENDA, perfil: 'vaqueiro', retiros: [] },
} as const;

function montar(agora = '2026-12-03T12:00:00.000Z') {
  const convites = criarRepositorioDeConvitesEmMemoria();
  const contas = criarContasEmMemoria(['ja@tem.com']);
  const dependencias = {
    convites,
    contas,
    cofre: criarCofreEmMemoria(['token-secreto']),
    relogio: criarRelogioEmMemoria(paraInstante(Date.parse(agora))),
  };
  return { convites, contas, dependencias };
}

describe('D-053 · convidar e aceitar', () => {
  it('o dono convida: o token volta uma vez e só o resumo fica guardado', async () => {
    const { convites, dependencias } = montar();
    const criado = await criarConvidarPessoa(dependencias)(DONO, PEDIDO);
    expect(criado).toEqual({
      ok: true,
      valor: { id: 'c1', token: 'token-secreto', expiraEm: '2026-12-10T12:00:00.000Z' },
    });
    expect([...convites.porResumo.keys()]).toEqual([resumoEmMemoria('token-secreto')]);
  });

  it('abrir mostra o convite com o e-mail mascarado; aceitar cria a conta e o vínculo uma vez só', async () => {
    const { convites, contas, dependencias } = montar();
    await criarConvidarPessoa(dependencias)(DONO, PEDIDO);
    const aberto = await criarAbrirConvite(dependencias)('token-secreto');
    expect(aberto.ok && aberto.valor.emailMascarado).toBe('p•••••@fazenda.com');
    const aceitar = criarAceitarConvite(dependencias);
    expect(await aceitar({ token: 'token-secreto', nome: 'Pessoa', senha: 'senha-forte' })).toEqual({
      ok: true,
      valor: { email: 'pessoa@fazenda.com' },
    });
    expect(convites.aceites).toEqual([{ conviteId: 'c1', usuarioId: 'conta-pessoa@fazenda.com', nome: 'Pessoa' }]);
    expect(contas.emails.has('pessoa@fazenda.com')).toBe(true);
    const deNovo = await aceitar({ token: 'token-secreto', nome: 'Pessoa', senha: 'senha-forte' });
    expect(deNovo.ok ? 'ok' : deNovo.erro.codigo).toBe('convite_usado');
  });

  it('token errado e senha curta são recusados sem gravar', async () => {
    const { convites, dependencias } = montar();
    await criarConvidarPessoa(dependencias)(DONO, { ...PEDIDO, email: 'ja@tem.com' });
    const aceitar = criarAceitarConvite(dependencias);
    const codigo = async (token: string, senha: string) => {
      const r = await aceitar({ token, nome: 'Pessoa', senha });
      return r.ok ? 'ok' : r.erro.codigo;
    };
    expect(await codigo('outro', 'senha-forte')).toBe('convite_invalido');
    expect(await codigo('token-secreto', 'curta')).toBe('senha_curta');
    expect(convites.aceites).toEqual([]);
  });

  it('D-947 · conta que já existe entra com a senha e só vincula: não cria conta nova nem duplica usuario', async () => {
    const { convites, contas, dependencias } = montar();
    await criarConvidarPessoa(dependencias)(DONO, { ...PEDIDO, email: 'ja@tem.com' });
    const antes = new Map(contas.emails);
    const aceitar = criarAceitarConvite(dependencias);

    const aceito = await aceitar({ token: 'token-secreto', nome: 'Pessoa Que Ja Tem Conta', senha: 'senha-forte' });

    expect(aceito).toEqual({ ok: true, valor: { email: 'ja@tem.com' } });
    expect(contas.emails).toEqual(antes);
    expect(convites.aceites).toEqual([
      { conviteId: 'c1', usuarioId: 'conta-ja@tem.com', nome: 'Pessoa Que Ja Tem Conta' },
    ]);
  });

  it('conta que já existe com senha errada não vincula nada', async () => {
    const { convites, dependencias } = montar();
    await criarConvidarPessoa(dependencias)(DONO, { ...PEDIDO, email: 'ja@tem.com' });
    const aceitar = criarAceitarConvite(dependencias);
    const recusado = await aceitar({ token: 'token-secreto', nome: 'Pessoa', senha: '   ' });
    expect(recusado.ok ? 'ok' : recusado.erro.codigo).toBe('senha_curta');
    expect(convites.aceites).toEqual([]);
  });

  it('convite vencido não abre e a revogação confere a versão', async () => {
    const { dependencias } = montar();
    await criarConvidarPessoa(dependencias)(DONO, PEDIDO);
    const depois = montar('2026-12-11T12:00:00.000Z').dependencias;
    const vencido = await criarAbrirConvite({ ...depois, convites: dependencias.convites })('token-secreto');
    expect(vencido.ok ? 'ok' : vencido.erro.codigo).toBe('convite_vencido');
    const revogar = criarRevogarConvite(dependencias);
    const antiga = await revogar(DONO, { id: 'c1', versao: 7 });
    expect(antiga.ok ? 'ok' : antiga.erro.codigo).toBe('registro_desatualizado');
    expect(await revogar(DONO, { id: 'c1', versao: 1 })).toEqual({ ok: true, valor: { id: 'c1', versao: 2 } });
  });
});
