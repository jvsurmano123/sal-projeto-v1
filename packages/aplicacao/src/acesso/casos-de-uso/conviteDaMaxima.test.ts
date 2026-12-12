import { falha, paraInstante, type SituacaoDoEmail, type UsuarioParaAutorizar } from '@central/dominio';
import { describe, expect, it } from 'vitest';
import { criarEnviarConvitePorEmail } from '../../email/casos-de-uso/enviarConvitePorEmail.ts';
import { criarCofreEmMemoria, criarRepositorioDeConvitesEmMemoria } from '../../testes/acessoEmMemoria.ts';
import { criarRelogioEmMemoria } from '../../testes/emMemoria.ts';
import {
  criarEnviadorDeEmailEmMemoria,
  type OpcoesDoEnviadorEmMemoria,
} from '../../testes/enviadorDeEmailEmMemoria.ts';
import { criarConvidarPessoa } from './convites.ts';

const DIRETORIA: UsuarioParaAutorizar = { id: 'diretoria', equipeMaxima: ['diretoria'], vinculos: [] };
const PEDIDO = {
  id: 'c1',
  email: 'nova@maxima.com',
  nome: 'Nova',
  alvo: { tipo: 'maxima', papel: 'consultor', regiaoId: 'regiao-norte' },
} as const;

function montar(
  situacoes: Readonly<Record<string, SituacaoDoEmail>> = {},
  opcoes: { readonly enviador?: OpcoesDoEnviadorEmMemoria; readonly link?: string | null } = {},
) {
  const convites = criarRepositorioDeConvitesEmMemoria([], situacoes);
  const enviador = criarEnviadorDeEmailEmMemoria(opcoes.enviador);
  const link = opcoes.link === undefined ? 'https://central.maxima.test' : opcoes.link;
  const convidar = criarConvidarPessoa({
    convites,
    cofre: criarCofreEmMemoria(['token-secreto']),
    relogio: criarRelogioEmMemoria(paraInstante(Date.parse('2026-12-03T12:00:00.000Z'))),
    envio: {
      linkDoConvite: (token) => (link === null ? null : `${link}/convite/${token}`),
      enviar: criarEnviarConvitePorEmail({ enviador }),
    },
  });
  return { convites, enviador, convidar };
}

describe('B1 · D-950 · recusas na hora do convite da Máxima', () => {
  it('e-mail de quem já está ativo na equipe é recusado sem sortear token nem gravar', async () => {
    const { convites, enviador, convidar } = montar({ 'nova@maxima.com': 'na_equipe' });
    expect(await convidar(DIRETORIA, { ...PEDIDO, email: ' Nova@Maxima.com ' })).toEqual(
      falha({ codigo: 'email_indisponivel' }),
    );
    expect(convites.porResumo.size).toBe(0);
    expect(enviador.enviados).toEqual([]);
  });

  it('e-mail de usuário de fazenda recebe o mesmo código, sem revelar a situação do e-mail', async () => {
    const { convites, convidar } = montar({ 'nova@maxima.com': 'fazenda' });
    expect(await convidar(DIRETORIA, PEDIDO)).toEqual(falha({ codigo: 'email_indisponivel' }));
    expect(convites.porResumo.size).toBe(0);
  });

  it('a falha de leitura da situação do e-mail sobe sem gravar', async () => {
    const { convites } = montar();
    const convidar = criarConvidarPessoa({
      convites: { ...convites, lerSituacaoDoEmail: () => Promise.resolve(falha({ codigo: 'sem_conexao' })) },
      cofre: criarCofreEmMemoria(['token-secreto']),
      relogio: criarRelogioEmMemoria(paraInstante(Date.parse('2026-12-03T12:00:00.000Z'))),
    });
    expect(await convidar(DIRETORIA, PEDIDO)).toEqual(falha({ codigo: 'sem_conexao' }));
    expect(convites.porResumo.size).toBe(0);
  });
});

describe('B1 · A8 · o convite da Máxima sai por e-mail', () => {
  it('cria, envia com o link do convite e devolve emailEnviado verdadeiro', async () => {
    const { enviador, convidar } = montar();
    const criado = await convidar(DIRETORIA, PEDIDO);
    expect(criado).toEqual({
      ok: true,
      valor: { id: 'c1', token: 'token-secreto', expiraEm: '2026-12-10T12:00:00.000Z', emailEnviado: true },
    });
    expect(enviador.enviados).toHaveLength(1);
    expect(enviador.enviados[0]?.para).toBe('nova@maxima.com');
    expect(enviador.enviados[0]?.texto).toContain('https://central.maxima.test/convite/token-secreto');
    expect(enviador.enviados[0]?.texto).toContain('como consultor');
  });

  it('falha no envio não derruba o convite: fica gravado e emailEnviado é falso', async () => {
    const { convites, convidar } = montar(
      {},
      { enviador: { falha: { codigo: 'falha_do_fornecedor', situacao: 500 } } },
    );
    const criado = await convidar(DIRETORIA, PEDIDO);
    expect(criado.ok && criado.valor.emailEnviado).toBe(false);
    expect(convites.porResumo.size).toBe(1);
  });

  it('sem a URL do app configurada, não envia e o link continua para copiar', async () => {
    const { enviador, convidar } = montar({}, { link: null });
    const criado = await convidar(DIRETORIA, PEDIDO);
    expect(criado.ok && criado.valor.emailEnviado).toBe(false);
    expect(enviador.enviados).toEqual([]);
  });

  it('o envio que lança erro também não derruba o convite', async () => {
    const { convites } = montar();
    const convidar = criarConvidarPessoa({
      convites,
      cofre: criarCofreEmMemoria(['token-secreto']),
      relogio: criarRelogioEmMemoria(paraInstante(Date.parse('2026-12-03T12:00:00.000Z'))),
      envio: { linkDoConvite: () => 'https://x/convite/t', enviar: () => Promise.reject(new Error('rede')) },
    });
    const criado = await convidar(DIRETORIA, PEDIDO);
    expect(criado.ok && criado.valor.emailEnviado).toBe(false);
  });
});
