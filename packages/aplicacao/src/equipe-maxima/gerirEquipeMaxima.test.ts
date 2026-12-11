import { falha, type MembroDaEquipeMaxima } from '@central/dominio';
import { describe, expect, it } from 'vitest';
import { criarEquipeMaximaEmMemoria } from '../testes/equipeMaximaEmMemoria.ts';
import { criarGerirEquipeMaxima } from './gerirEquipeMaxima.ts';

const NORTE = 'regiao-norte';
const SUL = 'regiao-sul';

const membro = (
  usuarioId: string,
  papel: MembroDaEquipeMaxima['lugares'][number]['papel'],
  regiaoId: string | null = null,
): MembroDaEquipeMaxima => ({ usuarioId, ativo: true, lugares: [{ papel, regiaoId, ativo: true }] });

const EQUIPE = [
  membro('diretoria', 'diretoria'),
  membro('diretoria-2', 'diretoria'),
  membro('gestor-norte', 'gestor', NORTE),
  membro('consultor-norte', 'consultor', NORTE),
  membro('consultor-sul', 'consultor', SUL),
];

const ATRIBUICOES = [
  { clienteId: 'c1', consultorId: 'consultor-norte', regiaoDoCliente: NORTE },
  { clienteId: 'c2', consultorId: 'consultor-norte', regiaoDoCliente: SUL },
  { clienteId: 'c3', consultorId: 'consultor-sul', regiaoDoCliente: SUL },
];

function montar() {
  const memoria = criarEquipeMaximaEmMemoria(EQUIPE, ATRIBUICOES);
  return { memoria, gerir: criarGerirEquipeMaxima(memoria) };
}

describe('D-942 · D-986 · gerir a equipe Máxima', () => {
  it('desativar corta as sessões no Auth e passa os clientes ao gestor ou à diretoria', async () => {
    const { memoria, gerir } = montar();
    const feito = await gerir('gestor-norte', {
      chave: 'k1',
      usuarioId: 'consultor-norte',
      comando: { tipo: 'desativar' },
    });
    expect(feito).toEqual({ ok: true, valor: { clientes: 2, paraGestor: 1, paraDiretoria: 1 } });
    expect(memoria.sessoesCortadas.has('consultor-norte')).toBe(true);
    expect(memoria.membros.get('consultor-norte')?.ativo).toBe(false);
  });

  it('reativar devolve a sessão sem devolver clientes', async () => {
    const { memoria, gerir } = montar();
    await gerir('diretoria', { chave: 'k1', usuarioId: 'consultor-norte', comando: { tipo: 'desativar' } });
    const feito = await gerir('diretoria', {
      chave: 'k2',
      usuarioId: 'consultor-norte',
      comando: { tipo: 'reativar' },
    });
    expect(feito).toEqual({ ok: true, valor: { clientes: 0, paraGestor: 0, paraDiretoria: 0 } });
    expect(memoria.sessoesCortadas.has('consultor-norte')).toBe(false);
    expect(memoria.atribuicoes.filter((a) => a.consultorId === 'consultor-norte')).toEqual([]);
  });

  it('recusa sem gravar nem cortar sessão quando o gestor sai do alcance', async () => {
    const { memoria, gerir } = montar();
    const feito = await gerir('gestor-norte', {
      chave: 'k1',
      usuarioId: 'consultor-sul',
      comando: { tipo: 'desativar' },
    });
    expect(feito).toEqual(falha({ codigo: 'fora_do_alcance_na_equipe_maxima' }));
    expect(memoria.gravados).toEqual([]);
    expect(memoria.sessoesCortadas.size).toBe(0);
  });

  it('quem não é da equipe não alcança ninguém', async () => {
    const { gerir } = montar();
    expect(
      await gerir('estranho', { chave: 'k1', usuarioId: 'consultor-norte', comando: { tipo: 'desativar' } }),
    ).toEqual(falha({ codigo: 'fora_do_alcance_na_equipe_maxima' }));
  });

  it('se o banco recusa, a sessão cortada é devolvida', async () => {
    const memoria = criarEquipeMaximaEmMemoria(EQUIPE, ATRIBUICOES);
    const gerir = criarGerirEquipeMaxima({
      ...memoria,
      equipe: { ...memoria.equipe, gravar: () => Promise.resolve(falha({ codigo: 'registro_recusado' })) },
    });
    const feito = await gerir('diretoria', { chave: 'k1', usuarioId: 'consultor-sul', comando: { tipo: 'desativar' } });
    expect(feito).toEqual(falha({ codigo: 'registro_recusado' }));
    expect(memoria.sessoesCortadas.size).toBe(0);
  });

  it('se o Auth falha, nada é gravado', async () => {
    const memoria = criarEquipeMaximaEmMemoria(EQUIPE, ATRIBUICOES);
    const gerir = criarGerirEquipeMaxima({
      ...memoria,
      sessoes: { ...memoria.sessoes, cortar: () => Promise.resolve(falha({ codigo: 'sem_conexao' })) },
    });
    const feito = await gerir('diretoria', { chave: 'k1', usuarioId: 'consultor-sul', comando: { tipo: 'desativar' } });
    expect(feito).toEqual(falha({ codigo: 'sem_conexao' }));
    expect(memoria.gravados).toEqual([]);
  });

  it('trocar o papel de consultor para gestor libera a carteira sem cortar o acesso', async () => {
    const { memoria, gerir } = montar();
    const feito = await gerir('diretoria', {
      chave: 'k1',
      usuarioId: 'consultor-sul',
      comando: { tipo: 'trocar_papel', papel: 'gestor', regiaoId: SUL },
    });
    expect(feito).toEqual({ ok: true, valor: { clientes: 1, paraGestor: 1, paraDiretoria: 0 } });
    expect(memoria.sessoesCortadas.size).toBe(0);
  });
});
