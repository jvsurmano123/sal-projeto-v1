import { describe, expect, it } from 'vitest';
import type { Resultado } from '../compartilhado/resultado.ts';
import {
  clientesQueSaemDoMembro,
  decidirGestaoDaEquipeMaxima,
  type ComandoDaEquipeMaxima,
  type MembroDaEquipeMaxima,
} from './equipeMaxima.ts';

const NORTE = 'regiao-norte';
const SUL = 'regiao-sul';

function membro(
  usuarioId: string,
  papel: MembroDaEquipeMaxima['lugares'][number]['papel'],
  regiaoId: string | null = null,
): MembroDaEquipeMaxima {
  return { usuarioId, ativo: true, lugares: [{ papel, regiaoId, ativo: true }] };
}

const DIRETORIA = membro('diretoria-1', 'diretoria');
const OUTRA_DIRETORIA = membro('diretoria-2', 'diretoria');
const GESTOR_NORTE = membro('gestor-norte', 'gestor', NORTE);
const CONSULTOR_NORTE = membro('consultor-norte', 'consultor', NORTE);
const CONSULTOR_SUL = membro('consultor-sul', 'consultor', SUL);

const DESATIVAR: ComandoDaEquipeMaxima = { tipo: 'desativar' };
const codigo = (resultado: Resultado<unknown, { readonly codigo: string }>) =>
  resultado.ok ? 'ok' : resultado.erro.codigo;

const por = (autor: MembroDaEquipeMaxima, diretoriasAtivas = 2) => ({ autor, diretoriasAtivas });

describe('D-942 · desativar e trocar papel na equipe Máxima', () => {
  it('a diretoria desativa qualquer pessoa, e o acesso é cortado com a carteira liberada', () => {
    const decidido = decidirGestaoDaEquipeMaxima(CONSULTOR_SUL, DESATIVAR, por(DIRETORIA));
    expect(decidido).toMatchObject({
      ok: true,
      valor: { membro: { ativo: false }, cortaOAcesso: true, liberaACarteira: true, devolveOAcesso: false },
    });
    expect(codigo(decidirGestaoDaEquipeMaxima(GESTOR_NORTE, DESATIVAR, por(DIRETORIA)))).toBe('ok');
  });

  it('o gestor só alcança consultores da própria região', () => {
    expect(codigo(decidirGestaoDaEquipeMaxima(CONSULTOR_NORTE, DESATIVAR, por(GESTOR_NORTE)))).toBe('ok');
    expect(codigo(decidirGestaoDaEquipeMaxima(CONSULTOR_SUL, DESATIVAR, por(GESTOR_NORTE)))).toBe(
      'fora_do_alcance_na_equipe_maxima',
    );
    expect(codigo(decidirGestaoDaEquipeMaxima(membro('g2', 'gestor', NORTE), DESATIVAR, por(GESTOR_NORTE)))).toBe(
      'fora_do_alcance_na_equipe_maxima',
    );
    expect(
      codigo(
        decidirGestaoDaEquipeMaxima(
          CONSULTOR_NORTE,
          { tipo: 'trocar_papel', papel: 'gestor', regiaoId: NORTE },
          por(GESTOR_NORTE),
        ),
      ),
    ).toBe('fora_do_alcance_na_equipe_maxima');
    expect(
      codigo(decidirGestaoDaEquipeMaxima(CONSULTOR_NORTE, { tipo: 'trocar_regiao', regiaoId: SUL }, por(GESTOR_NORTE))),
    ).toBe('fora_do_alcance_na_equipe_maxima');
  });

  it('o gestor alcança o consultor que veio de outra região: só os lugares ativos contam', () => {
    const transferido: MembroDaEquipeMaxima = {
      usuarioId: 'transferido',
      ativo: true,
      lugares: [
        { papel: 'consultor', regiaoId: SUL, ativo: false },
        { papel: 'consultor', regiaoId: NORTE, ativo: true },
      ],
    };
    expect(codigo(decidirGestaoDaEquipeMaxima(transferido, DESATIVAR, por(GESTOR_NORTE)))).toBe('ok');
  });

  it('consultor e quem está desativado não alcançam ninguém', () => {
    expect(codigo(decidirGestaoDaEquipeMaxima(CONSULTOR_SUL, DESATIVAR, por(CONSULTOR_NORTE)))).toBe(
      'fora_do_alcance_na_equipe_maxima',
    );
    const gestorInativo = { ...GESTOR_NORTE, ativo: false };
    expect(codigo(decidirGestaoDaEquipeMaxima(CONSULTOR_NORTE, DESATIVAR, por(gestorInativo)))).toBe(
      'fora_do_alcance_na_equipe_maxima',
    );
  });

  it('ninguém desativa a si mesmo', () => {
    expect(codigo(decidirGestaoDaEquipeMaxima(DIRETORIA, DESATIVAR, por(DIRETORIA)))).toBe('nao_muda_o_proprio_acesso');
  });

  it('a última diretoria ativa não é desativada nem troca de papel', () => {
    expect(codigo(decidirGestaoDaEquipeMaxima(OUTRA_DIRETORIA, DESATIVAR, por(DIRETORIA, 1)))).toBe(
      'ultima_diretoria_ativa',
    );
    expect(
      codigo(
        decidirGestaoDaEquipeMaxima(
          OUTRA_DIRETORIA,
          { tipo: 'trocar_papel', papel: 'diretoria_tecnica', regiaoId: null },
          por(DIRETORIA, 1),
        ),
      ),
    ).toBe('ultima_diretoria_ativa');
    expect(codigo(decidirGestaoDaEquipeMaxima(OUTRA_DIRETORIA, DESATIVAR, por(DIRETORIA, 2)))).toBe('ok');
  });

  it('reativar devolve o acesso sem devolver a carteira', () => {
    const inativo = { ...CONSULTOR_NORTE, ativo: false };
    expect(decidirGestaoDaEquipeMaxima(inativo, { tipo: 'reativar' }, por(DIRETORIA))).toMatchObject({
      ok: true,
      valor: { membro: { ativo: true }, devolveOAcesso: true, liberaACarteira: false, cortaOAcesso: false },
    });
    expect(codigo(decidirGestaoDaEquipeMaxima(CONSULTOR_NORTE, { tipo: 'reativar' }, por(DIRETORIA)))).toBe(
      'situacao_nao_permite',
    );
    expect(codigo(decidirGestaoDaEquipeMaxima(inativo, DESATIVAR, por(DIRETORIA)))).toBe('situacao_nao_permite');
  });

  it('trocar o papel desliga o lugar antigo, e sair de consultor libera a carteira', () => {
    const decidido = decidirGestaoDaEquipeMaxima(
      CONSULTOR_NORTE,
      { tipo: 'trocar_papel', papel: 'gestor', regiaoId: NORTE },
      por(DIRETORIA),
    );
    expect(decidido).toMatchObject({
      ok: true,
      valor: {
        liberaACarteira: true,
        cortaOAcesso: false,
        membro: {
          lugares: [
            { papel: 'consultor', regiaoId: NORTE, ativo: false },
            { papel: 'gestor', regiaoId: NORTE, ativo: true },
          ],
        },
      },
    });
  });

  it('trocar a região mantém o papel e a carteira do consultor', () => {
    expect(
      decidirGestaoDaEquipeMaxima(CONSULTOR_NORTE, { tipo: 'trocar_regiao', regiaoId: SUL }, por(DIRETORIA)),
    ).toMatchObject({
      ok: true,
      valor: { liberaACarteira: false, membro: { lugares: [{ ativo: false }, { papel: 'consultor', regiaoId: SUL }] } },
    });
  });

  it('a região tem de combinar com o papel', () => {
    const papel = (p: 'gestor' | 'diretoria', regiaoId: string | null) =>
      codigo(
        decidirGestaoDaEquipeMaxima(CONSULTOR_NORTE, { tipo: 'trocar_papel', papel: p, regiaoId }, por(DIRETORIA)),
      );
    expect(papel('gestor', null)).toBe('regiao_nao_combina_com_o_papel');
    expect(papel('diretoria', NORTE)).toBe('regiao_nao_combina_com_o_papel');
    expect(
      codigo(decidirGestaoDaEquipeMaxima(DIRETORIA, { tipo: 'trocar_regiao', regiaoId: NORTE }, por(OUTRA_DIRETORIA))),
    ).toBe('regiao_nao_combina_com_o_papel');
  });

  it('pessoa que não está na equipe não é encontrada', () => {
    expect(codigo(decidirGestaoDaEquipeMaxima(null, DESATIVAR, por(DIRETORIA)))).toBe('registro_nao_encontrado');
  });

  it('conta os clientes distintos que saem da carteira da pessoa', () => {
    const atribuicoes = [
      { clienteId: 'c1', consultorId: 'consultor-norte' },
      { clienteId: 'c1', consultorId: 'consultor-norte' },
      { clienteId: 'c2', consultorId: 'consultor-norte' },
      { clienteId: 'c3', consultorId: 'consultor-sul' },
    ];
    expect(clientesQueSaemDoMembro(atribuicoes, 'consultor-norte')).toBe(2);
  });
});
