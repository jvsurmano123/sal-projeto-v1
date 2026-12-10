import { describe, expect, it } from 'vitest';
import { exemplosIndisponiveis, paginaDoClienteIndisponivel } from '../plataforma/indisponivel/index.ts';
import type { Ambiente } from './ambiente';
import { comporCasosDeUso } from './composicao';

const AMBIENTE: Ambiente = {
  supabase: { url: 'http://localhost:54321', chavePublica: 'chave-de-teste' },
  enderecoDoAppAtual: 'https://app-atual.maxima.test/',
  nome: 'homologacao',
};

const GRUPOS_DA_PAGINA = [
  'visao',
  'rebanho',
  'nutricao',
  'pastagem',
  'planos',
  'estoque',
  'rotina',
  'documentos',
  'cadastro',
] as const;

const GRUPOS_DE_EXEMPLOS = ['acesso', 'consultor', 'fazenda', 'gestao', 'padroes'] as const;

describe('D-963 · D-982 · a composição de produção devolve Indisponível para cada leitor sem banco', () => {
  it('confere todos os leitores que continuam sendo o fallback de indisponível', async () => {
    const casos = comporCasosDeUso(AMBIENTE, window.localStorage);
    const conferidos: string[] = [];

    async function conferir(nome: string, leitor: unknown) {
      expect(typeof leitor, `${nome} precisa ser uma função`).toBe('function');
      if (typeof leitor !== 'function') return;
      const resultado: unknown = await Reflect.apply(leitor, undefined, ['fazenda-de-teste']);
      expect(resultado, nome).toMatchObject({ ok: false, erro: { codigo: 'indisponivel' } });
      conferidos.push(nome);
    }

    for (const grupo of GRUPOS_DA_PAGINA) {
      const composto = casos.paginaDoCliente[grupo];
      const indisponivel = paginaDoClienteIndisponivel[grupo];
      for (const chave of Object.keys(indisponivel)) {
        if (Reflect.get(composto, chave) === Reflect.get(indisponivel, chave)) {
          await conferir(`${grupo}.${chave}`, Reflect.get(composto, chave));
        }
      }
    }

    for (const grupo of GRUPOS_DE_EXEMPLOS) {
      const composto = casos.exemplos[grupo];
      const indisponivel = exemplosIndisponiveis[grupo];
      for (const chave of Object.keys(indisponivel)) {
        if (Reflect.get(composto, chave) === Reflect.get(indisponivel, chave)) {
          await conferir(`${grupo}.${chave}`, Reflect.get(composto, chave));
        }
      }
    }

    expect(conferidos).toEqual(
      expect.arrayContaining([
        'documentos.cofre',
        'documentos.dossie',
        'documentos.retrospectiva',
        'cadastro.importacao',
        'consultor.lerConhecimento',
        'consultor.lerConversa',
        'consultor.lerAjuda',
        'consultor.lerAgentes',
      ]),
    );
  });
});
