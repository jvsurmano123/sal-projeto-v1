import { describe, expect, it } from 'vitest';
import { capacidadeEMargemDaRegiao, type LinhasDaCargaComCusto } from './cargaDaRegiao.ts';
import { carteiraDaRegiao, equipeDaRegiao, type LinhasDaRegiao } from './regiaoDaGestao.ts';
import { recortarLinhasDaRegiao } from './recorteDaRegiao.ts';

const DIRETORIA = 'diretoria';

const LINHAS: LinhasDaRegiao = {
  eu: DIRETORIA,
  hoje: '2026-12-10',
  equipe: [
    { usuario_id: DIRETORIA, papel: 'diretoria', regiao_id: null, ativo: true },
    { usuario_id: 'ana', papel: 'consultor', regiao_id: 'co', ativo: true },
    { usuario_id: 'bia', papel: 'consultor', regiao_id: 'ne', ativo: true },
  ],
  usuarios: [
    { id: 'ana', nome: 'Consultora A', ativo: true },
    { id: 'bia', nome: 'Consultora B', ativo: true },
  ],
  regioes: [
    { id: 'co', nome: 'Região A' },
    { id: 'ne', nome: 'Região B' },
  ],
  fazendas: [
    { id: 'f1', cliente_id: 'c1', regiao_id: 'co' },
    { id: 'f2', cliente_id: 'c2', regiao_id: 'ne' },
  ],
  clientes: [
    { id: 'c1', nome: 'Cliente 1' },
    { id: 'c2', nome: 'Cliente 2' },
  ],
  atribuicoes: [
    { cliente_id: 'c1', consultor_id: 'ana', tipo: 'responsavel', inicio: '2026-01-01', fim: null, temporaria: false },
    { cliente_id: 'c2', consultor_id: 'bia', tipo: 'responsavel', inicio: '2026-01-01', fim: null, temporaria: false },
  ],
  contratos: [],
  visitas: [
    { consultor_id: 'ana', dia: '2026-12-02', situacao: 'concluida', fazenda_id: 'f1' },
    { consultor_id: 'bia', dia: '2026-12-03', situacao: 'concluida', fazenda_id: 'f2' },
  ],
  composicoes: [
    { fazenda_id: 'f1', cabecas: 100 },
    { fazenda_id: 'f2', cabecas: 300 },
  ],
  saudes: [],
};

const CARGA: LinhasDaCargaComCusto = {
  visitas: [
    {
      consultor_id: 'ana',
      fazenda_id: 'f1',
      dia: '2026-12-02',
      situacao: 'concluida',
      checkin_em: '2026-12-02T11:00:00Z',
      checkout_em: '2026-12-02T13:00:00Z',
    },
    {
      consultor_id: 'bia',
      fazenda_id: 'f2',
      dia: '2026-12-03',
      situacao: 'concluida',
      checkin_em: '2026-12-03T11:00:00Z',
      checkout_em: '2026-12-03T14:00:00Z',
    },
  ],
  capacidades: [],
  contratos: [],
  valores: [],
  custo: { comPadraoDeTempo: false, custoPorCliente: [], escritorio: [], despesas: [] },
};

describe('D-867 · "Todas as regiões" da diretoria', () => {
  it('em "Todas as regiões" a diretoria vê os totais reais das duas regiões', () => {
    const carteira = carteiraDaRegiao(recortarLinhasDaRegiao(LINHAS, null));
    expect(carteira.regiao).toBe('todas as regiões');
    expect(carteira.totalDeClientes).toBe(2);
    expect(capacidadeEMargemDaRegiao(LINHAS, CARGA).total.horasDeVisita).toBe(5);
  });

  it('ao escolher uma região, todas as telas mostram só os clientes, a equipe e as horas dela', () => {
    const recortadas = recortarLinhasDaRegiao(LINHAS, 'co');
    expect(carteiraDaRegiao(recortadas)).toMatchObject({ regiao: 'Região A', totalDeClientes: 1 });
    expect(equipeDaRegiao(recortadas).consultores.map(({ nome }) => nome)).toEqual(['Consultora A']);
    const custo = capacidadeEMargemDaRegiao(recortadas, CARGA);
    expect(custo.clientes.map(({ cliente }) => cliente)).toEqual(['Cliente 1']);
    expect(custo.total.horasDeVisita).toBe(2);
    expect(custo.carga.map(({ nome, horas }) => [nome, horas])).toEqual([['Consultora A', 2]]);
  });
});
