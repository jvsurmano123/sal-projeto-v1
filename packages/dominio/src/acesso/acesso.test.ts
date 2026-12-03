import { describe, expect, it } from 'vitest';
import type { UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import type { Resultado } from '../compartilhado/resultado.ts';
import {
  decidirAceiteDoConvite,
  decidirNovoConvite,
  decidirRevogacaoDoConvite,
  decidirValidadeDoConvite,
  expiracaoDoConvite,
  type Convite,
  type PedidoDeConvite,
} from './convite.ts';
import { decidirSituacaoDoTermo, type TermoDeUso } from './termo.ts';

const FAZENDA = 'fazenda-1';
const AGORA = '2026-12-03T12:00:00.000Z';
const codigo = (resultado: Resultado<unknown, { readonly codigo: string }>) =>
  resultado.ok ? 'ok' : resultado.erro.codigo;

const DONO: UsuarioParaAutorizar = {
  id: 'dono',
  equipeMaxima: [],
  vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil: 'admin', retiros: [] }],
};
const GERENTE: UsuarioParaAutorizar = {
  id: 'gerente',
  equipeMaxima: [],
  vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil: 'gerente', retiros: [] }],
};
const GESTOR: UsuarioParaAutorizar = { id: 'gestor', equipeMaxima: ['gestor'], vinculos: [] };
const DIRETORIA: UsuarioParaAutorizar = { id: 'diretoria', equipeMaxima: ['diretoria'], vinculos: [] };

const PARA_A_FAZENDA: PedidoDeConvite = {
  id: 'c1',
  email: '  Pessoa@Fazenda.COM ',
  nome: ' Pessoa ',
  alvo: { tipo: 'fazenda', fazendaId: FAZENDA, perfil: 'vaqueiro', retiros: [] },
};
const PARA_A_MAXIMA = (papel: 'consultor' | 'gestor'): PedidoDeConvite => ({
  id: 'c2',
  email: 'nova@maxima.com',
  nome: 'Nova',
  alvo: { tipo: 'maxima', papel, regiaoId: 'regiao-1' },
});

const CONVITE: Convite = {
  id: 'c1',
  versao: 1,
  email: 'pessoa@fazenda.com',
  nome: 'Pessoa',
  alvo: { tipo: 'fazenda', fazendaId: FAZENDA, perfil: 'vaqueiro', retiros: [] },
  criadoPor: 'dono',
  expiraEm: '2026-12-10T12:00:00.000Z',
  situacao: 'pendente',
};

describe('D-053 · D-845 · quem convida e para qual papel', () => {
  it('o dono convida para a própria fazenda; o e-mail e o nome são limpos e o convite vale 7 dias', () => {
    const decidido = decidirNovoConvite(PARA_A_FAZENDA, { autor: DONO, agora: AGORA });
    expect(decidido).toEqual({
      ok: true,
      valor: { ...CONVITE, expiraEm: expiracaoDoConvite(AGORA) },
    });
    expect(expiracaoDoConvite(AGORA)).toBe('2026-12-10T12:00:00.000Z');
  });

  it.each([
    ['gerente da fazenda', GERENTE, PARA_A_FAZENDA, 'acao_fora_do_perfil'],
    ['gestor para a fazenda', GESTOR, PARA_A_FAZENDA, 'sem_vinculo_com_a_fazenda'],
    ['gestor convidando outro gestor', GESTOR, PARA_A_MAXIMA('gestor'), 'acao_fora_do_papel_na_equipe'],
    ['dono convidando para a Máxima', DONO, PARA_A_MAXIMA('consultor'), 'acao_fora_do_papel_na_equipe'],
    ['gestor convidando consultor', GESTOR, PARA_A_MAXIMA('consultor'), 'ok'],
    ['diretoria convidando gestor', DIRETORIA, PARA_A_MAXIMA('gestor'), 'ok'],
  ])('%s: %s', (_rotulo, autor, pedido, esperado) => {
    expect(codigo(decidirNovoConvite(pedido, { autor, agora: AGORA }))).toBe(esperado);
  });

  it('recusa e-mail inválido, nome vazio e capataz sem retiro', () => {
    const contexto = { autor: DONO, agora: AGORA };
    expect(codigo(decidirNovoConvite({ ...PARA_A_FAZENDA, email: 'sem-arroba' }, contexto))).toBe('email_invalido');
    expect(codigo(decidirNovoConvite({ ...PARA_A_FAZENDA, nome: '  ' }, contexto))).toBe('nome_obrigatorio');
    const capataz = { tipo: 'fazenda', fazendaId: FAZENDA, perfil: 'capataz', retiros: [] } as const;
    expect(codigo(decidirNovoConvite({ ...PARA_A_FAZENDA, alvo: capataz }, contexto))).toBe('capataz_sem_retiro');
  });
});

describe('D-053 · o convite vale uma vez, até vencer', () => {
  it.each([
    ['inexistente', null, 'convite_invalido'],
    ['já aceito', { ...CONVITE, situacao: 'aceito' as const }, 'convite_usado'],
    ['revogado', { ...CONVITE, situacao: 'revogado' as const }, 'convite_revogado'],
    ['vencido', { ...CONVITE, expiraEm: AGORA }, 'convite_vencido'],
    ['pendente e no prazo', CONVITE, 'ok'],
  ])('%s', (_rotulo, convite, esperado) => {
    expect(codigo(decidirValidadeDoConvite(convite, AGORA))).toBe(esperado);
  });

  it('aceitar pede nome e senha de pelo menos 8 caracteres', () => {
    expect(codigo(decidirAceiteDoConvite(CONVITE, { nome: 'Ana', senha: 'curta', agora: AGORA }))).toBe('senha_curta');
    expect(codigo(decidirAceiteDoConvite(CONVITE, { nome: ' ', senha: 'senha-boa-1', agora: AGORA }))).toBe(
      'nome_obrigatorio',
    );
    expect(codigo(decidirAceiteDoConvite(CONVITE, { nome: 'Ana', senha: 'senha-boa-1', agora: AGORA }))).toBe('ok');
  });

  it('quem criou ou o dono revoga; o gerente não; convite aceito não se revoga', () => {
    expect(decidirRevogacaoDoConvite(CONVITE, DONO)).toEqual({
      ok: true,
      valor: { ...CONVITE, versao: 2, situacao: 'revogado' },
    });
    expect(codigo(decidirRevogacaoDoConvite(CONVITE, GERENTE))).toBe('acao_fora_do_perfil');
    expect(codigo(decidirRevogacaoDoConvite({ ...CONVITE, situacao: 'aceito' }, DONO))).toBe('situacao_nao_permite');
    expect(codigo(decidirRevogacaoDoConvite(null, DONO))).toBe('registro_nao_encontrado');
  });
});

describe('D-215 · o termo vigente precisa de aceite', () => {
  const TERMO: TermoDeUso = { versao: 3, publicadoEm: '2026-11-01', resumo: 'Resumo', paragrafos: ['Um'] };

  it('sem aceite da versão vigente fica pendente, mesmo com aceite de versão antiga', () => {
    expect(decidirSituacaoDoTermo(TERMO, [{ versao: 2, aceitoEm: AGORA }])).toEqual({ tipo: 'pendente', termo: TERMO });
  });

  it('com aceite da versão vigente libera, e sem termo publicado não bloqueia', () => {
    expect(decidirSituacaoDoTermo(TERMO, [{ versao: 3, aceitoEm: AGORA }])).toEqual({
      tipo: 'aceito',
      versao: 3,
      aceitoEm: AGORA,
    });
    expect(decidirSituacaoDoTermo(null, [])).toEqual({ tipo: 'sem_termo' });
  });
});
