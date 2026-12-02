import { describe, expect, it } from 'vitest';
import { criarAutenticadorEmMemoria } from '../../testes/emMemoria.ts';
import { criarLeitorDeVinculosEmMemoria } from '../../testes/panDaFazendaExemplo.ts';
import { criarLerUsuarioNaFazenda } from './lerUsuarioNaFazenda.ts';

const CONSULTOR = {
  id: 'consultor-responsavel',
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: 'fazenda-exemplo' }],
  equipeMaxima: ['consultor'],
} as const;

function montar(estado: 'ativa' | 'sem_sessao') {
  const autenticador = criarAutenticadorEmMemoria({
    contas: [],
    estadoInicial: estado === 'ativa' ? { tipo: 'ativa', sessao: { usuarioId: CONSULTOR.id } } : { tipo: 'sem_sessao' },
  });
  const vinculos = criarLeitorDeVinculosEmMemoria({ [CONSULTOR.id]: CONSULTOR });
  return { vinculos, lerUsuarioNaFazenda: criarLerUsuarioNaFazenda({ autenticador, vinculos }) };
}

describe('D-714 · ADR 0009 · usuário da sessão com os vínculos na fazenda, para autorizar a tela', () => {
  it('devolve o usuário da sessão com os vínculos dele', async () => {
    const { lerUsuarioNaFazenda } = montar('ativa');

    expect(await lerUsuarioNaFazenda('fazenda-exemplo')).toEqual({ ok: true, valor: CONSULTOR });
  });

  it('sem sessão, não lê vínculo nenhum', async () => {
    const { lerUsuarioNaFazenda } = montar('sem_sessao');

    expect(await lerUsuarioNaFazenda('fazenda-exemplo')).toEqual({ ok: false, erro: { codigo: 'sem_sessao' } });
  });

  it('devolve a falha de conexão ao ler os vínculos', async () => {
    const { lerUsuarioNaFazenda, vinculos } = montar('ativa');
    vinculos.falharAoLer({ codigo: 'sem_conexao' });

    expect(await lerUsuarioNaFazenda('fazenda-exemplo')).toEqual({ ok: false, erro: { codigo: 'sem_conexao' } });
  });
});
