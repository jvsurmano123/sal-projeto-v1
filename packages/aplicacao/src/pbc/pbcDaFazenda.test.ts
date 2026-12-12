import { describe, expect, it } from 'vitest';
import type { PastoDaTelaDePastagem } from '../pagina-do-cliente/index.ts';
import { pbcDaFazenda, type LeituraDoPbc } from './pbcDaFazenda.ts';

function pasto(ajustes: Partial<PastoDaTelaDePastagem> = {}): PastoDaTelaDePastagem {
  return {
    id: 'p1',
    nome: 'Mata 01',
    retiro: 'Mata',
    areaHa: 100,
    areaEfetivaHa: 80,
    capim: 'Marandu',
    perfilDeCrescimento: 'sem base',
    lote: 'L-07',
    cabecas: 100,
    capacidadeUa: 120,
    lotacaoUaHa: 1.2,
    suporteUaHa: 1.5,
    semPesagem: 'nao',
    vedadoHaDias: null,
    ocupadoHaDias: null,
    cochos: 1,
    condicao: 'boa',
    nivelDeInfestacao: 2,
    perfilDeInvasoras: 'media',
    aguada: 'boa',
    cerca: 'boa',
    condicaoDaCerca: 'boa',
    poligono: [],
    ...ajustes,
  };
}

const BASE: LeituraDoPbc = {
  hojeIso: '2026-12-04',
  fazenda: 'Fazenda Serra Dourada',
  cliente: 'Agropecuária',
  consultora: 'Rafael',
  pastos: [pasto(), pasto({ id: 'p2', nome: 'Mata 02', lotacaoUaHa: 2, semPesagem: 'sim' })],
  rebanho: {
    cabecas: 150,
    ua: 200,
    lotes: 2,
    semPesagem: 1,
    categorias: [
      { nome: 'Vaca', cabecas: 100 },
      { nome: 'Garrote', cabecas: 50 },
    ],
  },
  gmd: 0.5,
  mortalidade: { valor: 1, base: 150 },
  consumo: { real: 180, alvo: 200 },
  custo: null,
  suplementoKg: 3000,
  demandaDaSemanaKg: 210,
  chuva: { mm: 180, media: 200 },
  acoes: { abertas: 3, vencidas: 1, feitas: 2, total: 5 },
  alertasCriticos: 1,
  entregas: [{ titulo: 'PAN 2027 · v1', marca: 'Entregue 03/12', tom: 'info' }],
  indice: [
    { rotulo: 'cocho', percentual: 90 },
    { rotulo: 'ações', percentual: 40 },
  ],
  metas: [],
  abates: 10,
  arrobas: 180,
  notas: [
    { id: 'n1', visibilidade: 'publica', texto: 'Lotação na meta.', autor: 'Rafael', data: '01/12/2026' },
    { id: 'n2', visibilidade: 'privada', texto: 'Gerente novo.', autor: 'Rafael', data: '02/12/2026' },
  ],
  linhaDeBase: { periodo: { situacao: 'sem_implantacao' }, comparacoes: [] },
};

describe('T-200 · PBC monta os quatro blocos com o que o banco prova (D-043)', () => {
  it('calcula lotação, eficiência e chuva a partir dos pastos', () => {
    const pbc = pbcDaFazenda(BASE);
    const area = pbc.blocos[0];
    const lotacao = area?.numeros[0];
    expect(lotacao?.valor).toBe('1,60');
    expect(lotacao?.detalhe).toContain('1 de 2 pastos sem pesagem');
    expect(area?.numeros[1]?.valor).toBe('80');
    expect(area?.numeros[2]?.valor).toBe('180');
  });

  it('mostra GMD e mortalidade com o semáforo da meta', () => {
    const rebanho = pbcDaFazenda(BASE).blocos[1];
    expect(rebanho?.numeros[1]?.valor).toBe('0,50');
    expect(rebanho?.numeros[2]?.tom).toBe('ok');
    expect(rebanho?.grafico).toMatchObject({ tipo: 'barras' });
  });

  it('consumo fora da tolerância fica em atenção e o custo em R$ cai para a versão sem R$', () => {
    const nutricao = pbcDaFazenda(BASE).blocos[2];
    expect(nutricao?.numeros[0]?.tom).toBe('ok');
    expect(nutricao?.numeros[1]?.emReais).toBe('sim');
    expect(nutricao?.numeros[1]?.semReais?.rotulo).toBe('Suplemento distribuído');
    const fora = pbcDaFazenda({ ...BASE, consumo: { real: 260, alvo: 200 } }).blocos[2]?.numeros[0];
    expect(fora?.tom).toBe('danger');
  });

  it('quando falta base, escreve sem base em vez de inventar número', () => {
    const pbc = pbcDaFazenda({
      ...BASE,
      pastos: [],
      rebanho: { cabecas: 0, ua: 0, lotes: 0, semPesagem: 0, categorias: [] },
      gmd: null,
      mortalidade: null,
      consumo: null,
      chuva: null,
      indice: [],
    });
    expect(pbc.blocos[0]?.numeros[0]?.valor).toBe('sem base');
    expect(pbc.blocos[1]?.numeros[1]?.valor).toBe('sem pesagem');
    expect(pbc.blocos[1]?.numeros[2]?.valor).toBe('sem base');
    expect(pbc.blocos[2]?.numeros[0]?.valor).toBe('sem base');
    expect(pbc.indiceDeExecucao.palavra).toBe('Sem base');
  });

  it('a gaveta de lotação lista pasto, UA/ha e situação e conta os sem pesagem', () => {
    const detalhe = pbcDaFazenda(BASE).detalheDaLotacao;
    expect(detalhe.linhas.map((linha) => linha.situacao)).toEqual(['✓ Na meta', '✕ Acima']);
    expect(detalhe.total.nota).toBe('1 sem pesagem');
    expect(detalhe.total.uaHa).toBe('1,60');
  });

  it('D-165 · as notas lidas do banco chegam ao PBC; quem filtra a privada é a RLS e a visão do cliente', () => {
    expect(pbcDaFazenda(BASE).notas.map((nota) => nota.visibilidade)).toEqual(['publica', 'privada']);
  });

  it('D-984 · sem implantação o antes × depois diz que não há linha de base, sem número', () => {
    expect(pbcDaFazenda(BASE).antesEDepois).toEqual({ linhaDeBase: 'sem linha de base registrada', itens: [] });
  });
});
