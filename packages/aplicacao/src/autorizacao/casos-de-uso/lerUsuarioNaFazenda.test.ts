import { describe, expect, it } from 'vitest';
import { criarAutenticadorEmMemoria } from '../../testes/emMemoria.ts';
import { criarLeitorDeVinculosEmMemoria } from '../../testes/pastagemEmMemoria.ts';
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
  return criarLerUsuarioNaFazenda({ autenticador, vinculos });
}

describe('D-714 · ADR 0009 · usuário da sessão com os vínculos na fazenda, para autorizar a tela', () => {
  it('devolve o usuário da sessão com os vínculos dele', async () => {
    expect(await montar('ativa')('fazenda-exemplo')).toEqual({ ok: true, valor: CONSULTOR });
  });

  it('sem sessão, não lê vínculo nenhum', async () => {
    expect(await montar('sem_sessao')('fazenda-exemplo')).toEqual({ ok: false, erro: { codigo: 'sem_sessao' } });
  });
});
