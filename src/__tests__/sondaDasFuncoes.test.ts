import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { RESPOSTAS_ACEITAS, funcoesPublicadas, sondarFuncoes } from '../../scripts/sondar-funcoes.mjs';

const raiz = resolve(__dirname, '../..');

function sondaSimulada(respostas: Record<string, number | 'erro'>) {
  const chamadas: string[] = [];
  const buscar = async (url: string) => {
    chamadas.push(url);
    const resposta = respostas[url.replace('https://projeto.supabase.co/functions/v1/', '')];
    if (resposta === 'erro') throw new Error('sem rede');
    return { status: resposta ?? 404 };
  };
  return { buscar, chamadas };
}

describe('D-998 · a sonda final das funções espera 204 ou 401, nunca 404', () => {
  it('as únicas respostas aceitas são 204 e 401', () => {
    expect(RESPOSTAS_ACEITAS).toEqual([204, 401]);
  });

  it('lista todas as funções publicadas, sem a pasta compartilhada', () => {
    const funcoes = funcoesPublicadas(raiz);
    expect(funcoes).toContain('salvar-rascunho');
    expect(funcoes).toContain('aceitar-convite');
    expect(funcoes).not.toContain('_compartilhado');
    expect(funcoes).not.toContain('README.md');
  });

  it('passa quando todas respondem 204 ou 401', async () => {
    const sonda = sondaSimulada({ 'salvar-rascunho': 401, 'aceitar-convite': 204 });
    const resultado = await sondarFuncoes({
      url: 'https://projeto.supabase.co',
      funcoes: ['salvar-rascunho', 'aceitar-convite'],
      buscar: sonda.buscar,
    });
    expect(resultado).toMatchObject({ ok: true });
    expect(sonda.chamadas).toEqual([
      'https://projeto.supabase.co/functions/v1/salvar-rascunho',
      'https://projeto.supabase.co/functions/v1/aceitar-convite',
    ]);
  });

  it('falha no 404, apontando a função', async () => {
    const sonda = sondaSimulada({ 'salvar-rascunho': 401, 'funcao-que-sumiu': 404 });
    const resultado = await sondarFuncoes({
      url: 'https://projeto.supabase.co',
      funcoes: ['salvar-rascunho', 'funcao-que-sumiu'],
      buscar: sonda.buscar,
    });
    expect(resultado).toMatchObject({ ok: false });
    expect(resultado.fora?.map((fora) => `${fora.nome}=${fora.status}`)).toEqual(['funcao-que-sumiu=404']);
  });

  it('falha no 500 e na rede fora do ar', async () => {
    const sonda = sondaSimulada({ 'salvar-rascunho': 500 });
    expect(
      (
        await sondarFuncoes({
          url: 'https://projeto.supabase.co',
          funcoes: ['salvar-rascunho'],
          buscar: sonda.buscar,
        })
      ).ok,
    ).toBe(false);
    const semRede = sondaSimulada({ 'salvar-rascunho': 'erro' });
    expect(
      (
        await sondarFuncoes({
          url: 'https://projeto.supabase.co',
          funcoes: ['salvar-rascunho'],
          buscar: semRede.buscar,
        })
      ).ok,
    ).toBe(false);
  });
});
