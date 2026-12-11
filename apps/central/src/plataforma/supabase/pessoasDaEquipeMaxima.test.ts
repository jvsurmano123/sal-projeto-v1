import { describe, expect, it } from 'vitest';
import { pessoasDaEquipeMaxima } from './pessoasDaEquipeMaxima.ts';
import type { LinhasDaRegiao } from './regiaoDaGestao.ts';

const DIRETORA = 'diretora';
const GESTOR = 'gestor';
const RENATA = 'renata';
const BRUNO = 'bruno';
const CAIO = 'caio';

function atribuicao(cliente_id: string, consultor_id: string, fim: string | null = null) {
  return { cliente_id, consultor_id, tipo: 'responsavel', inicio: '2026-01-01', fim, temporaria: false };
}

function linhas(parte: Partial<LinhasDaRegiao> = {}): LinhasDaRegiao {
  return {
    eu: DIRETORA,
    hoje: '2026-12-10',
    equipe: [
      { usuario_id: DIRETORA, papel: 'diretoria', regiao_id: null, ativo: true },
      { usuario_id: GESTOR, papel: 'gestor', regiao_id: 'co', ativo: true },
      { usuario_id: RENATA, papel: 'consultor', regiao_id: 'co', ativo: true },
      { usuario_id: BRUNO, papel: 'consultor', regiao_id: 'norte', ativo: true },
      { usuario_id: CAIO, papel: 'consultor', regiao_id: 'co', ativo: true },
    ],
    usuarios: [
      { id: DIRETORA, nome: 'Diretora Lima', ativo: true },
      { id: GESTOR, nome: 'Marcos Coelho', ativo: true },
      { id: RENATA, nome: 'Renata Alves', ativo: true },
      { id: BRUNO, nome: 'Bruno Sales', ativo: true },
      { id: CAIO, nome: 'Caio Duarte', ativo: false },
      { id: 'dono', nome: 'Dono de fazenda', ativo: true },
    ],
    regioes: [
      { id: 'norte', nome: 'Norte' },
      { id: 'co', nome: 'Centro-Oeste' },
    ],
    fazendas: [],
    clientes: [],
    atribuicoes: [
      atribuicao('c1', RENATA),
      { ...atribuicao('c1', RENATA), tipo: 'secundario' },
      atribuicao('c2', RENATA),
      atribuicao('c3', RENATA, '2026-12-01'),
      atribuicao('c4', BRUNO),
    ],
    contratos: [],
    visitas: [],
    composicoes: [],
    saudes: [],
    ...parte,
  };
}

describe('B2 · pessoas da equipe Máxima lidas do banco', () => {
  it('lista só quem tem lugar na equipe, com papel, região, situação e clientes em aberto', () => {
    const lidas = pessoasDaEquipeMaxima(linhas());
    expect(lidas.pessoas.map(({ nome, papel, regiao, ativo, clientes }) => [nome, papel, regiao, ativo, clientes])).toEqual(
      [
        ['Bruno Sales', 'consultor', 'Norte', true, 1],
        ['Caio Duarte', 'consultor', 'Centro-Oeste', false, 0],
        ['Diretora Lima', 'diretoria', null, true, 0],
        ['Marcos Coelho', 'gestor', 'Centro-Oeste', true, 0],
        ['Renata Alves', 'consultor', 'Centro-Oeste', true, 2],
      ],
    );
  });

  it('diz se a região da pessoa tem gestor ativo, para mostrar o destino dos clientes', () => {
    const porNome = new Map(pessoasDaEquipeMaxima(linhas()).pessoas.map((p) => [p.nome, p.regiaoTemGestor]));
    expect(porNome.get('Renata Alves')).toBe(true);
    expect(porNome.get('Bruno Sales')).toBe(false);
    expect(porNome.get('Marcos Coelho')).toBe(false);
  });

  it('gestor desativado não conta como gestor da região', () => {
    const semGestor = linhas({
      usuarios: linhas().usuarios.map((u) => (u.id === GESTOR ? { ...u, ativo: false } : u)),
    });
    const renata = pessoasDaEquipeMaxima(semGestor).pessoas.find(({ usuarioId }) => usuarioId === RENATA);
    expect(renata?.regiaoTemGestor).toBe(false);
  });

  it('a diretoria tem alcance total; o gestor, só as regiões que gere', () => {
    expect(pessoasDaEquipeMaxima(linhas())).toMatchObject({ alcance: 'diretoria', regioesQueGerencio: [] });
    expect(pessoasDaEquipeMaxima(linhas({ eu: GESTOR }))).toMatchObject({
      alcance: 'gestor',
      regioesQueGerencio: ['co'],
      regiao: 'Centro-Oeste',
    });
    expect(pessoasDaEquipeMaxima(linhas({ eu: RENATA })).alcance).toBe('leitura');
  });

  it('quem está desativado perde o alcance, mesmo com o lugar ainda ativo', () => {
    const desativado = linhas({
      eu: CAIO,
      equipe: [...linhas().equipe, { usuario_id: CAIO, papel: 'gestor', regiao_id: 'co', ativo: true }],
    });
    expect(pessoasDaEquipeMaxima(desativado).alcance).toBe('leitura');
  });

  it('as regiões do seletor vêm em ordem alfabética', () => {
    expect(pessoasDaEquipeMaxima(linhas()).regioes.map(({ nome }) => nome)).toEqual(['Centro-Oeste', 'Norte']);
  });
});
