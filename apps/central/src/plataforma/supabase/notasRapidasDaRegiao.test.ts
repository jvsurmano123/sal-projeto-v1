import { describe, expect, it } from 'vitest';
import type { LinhasDaRegiao } from './linhasDaRegiao.ts';
import type { LinhaDaNotaRapida } from './notasRapidasDaRegiao.ts';
import { satisfacaoDaRegiao } from './satisfacaoDaRegiao.ts';

const LINHAS: LinhasDaRegiao = {
  eu: 'gestor',
  hoje: '2026-12-03',
  equipe: [
    { usuario_id: 'gestor', papel: 'gestor', regiao_id: 'co', ativo: true },
    { usuario_id: 'renata', papel: 'consultor', regiao_id: 'co', ativo: true },
    { usuario_id: 'paula', papel: 'consultor', regiao_id: 'co', ativo: true },
  ],
  usuarios: [
    { id: 'gestor', nome: 'Marcos Coelho', ativo: true },
    { id: 'renata', nome: 'Renata Alves', ativo: true },
    { id: 'paula', nome: 'Paula Menezes', ativo: true },
  ],
  regioes: [{ id: 'co', nome: 'Centro-Oeste' }],
  fazendas: [{ id: 'f1', cliente_id: 'c1' }],
  clientes: [{ id: 'c1', nome: 'Agropecuária Boa Vista' }],
  atribuicoes: [],
  contratos: [],
  visitas: [],
  composicoes: [],
  saudes: [],
};

function nota(evento: string, valor: number | null, extra: Partial<LinhaDaNotaRapida> = {}) {
  const [evento_tipo = '', evento_id = ''] = evento.split(':');
  return { fazenda_id: 'f1', evento_tipo, evento_id, nota: valor, respondido_em: '2026-11-20T12:00:00Z', ...extra };
}

describe('T-306 · nota rápida (1 a 5) após visita e entrega, últimos 90 dias (D3)', () => {
  it('faz a média das visitas e das entregas, conta as notas 1 ou 2 e dá a nota da visita a quem visitou, com 3 notas ou mais', () => {
    const tela = satisfacaoDaRegiao(LINHAS, [], {
      notas: [
        nota('visita:v1', 5),
        nota('visita:v2', 4),
        nota('visita:v3', 2),
        nota('visita:v4', 3),
        nota('entrega:e1', 1),
        nota('entrega:e2', 4),
      ],
      visitas: [
        { id: 'v1', consultor_id: 'renata' },
        { id: 'v2', consultor_id: 'renata' },
        { id: 'v3', consultor_id: 'paula' },
        { id: 'v4', consultor_id: 'renata' },
      ],
    });
    expect(tela.notaDasVisitas).toBe(3.5);
    expect(tela.notasDasVisitas).toBe(4);
    expect(tela.notaDasEntregas).toBe(2.5);
    expect(tela.notasDasEntregas).toBe(2);
    expect(tela.notasBaixas).toBe(2);
    expect(tela.consultores.map(({ nome, visita }) => [nome, visita])).toEqual([
      ['Paula Menezes', null],
      ['Renata Alves', 4],
    ]);
  });

  it('fora da região, dispensada ou com mais de 90 dias não entra; sem nota fica sem base', () => {
    const tela = satisfacaoDaRegiao(LINHAS, [], {
      notas: [
        nota('visita:v1', 5, { fazenda_id: 'f-de-outra-regiao' }),
        nota('visita:v2', null),
        nota('entrega:e1', 1, { respondido_em: '2026-09-01T12:00:00Z' }),
      ],
      visitas: [{ id: 'v1', consultor_id: 'renata' }],
    });
    expect(tela.notaDasVisitas).toBeNull();
    expect(tela.notasDasVisitas).toBe(0);
    expect(tela.notaDasEntregas).toBeNull();
    expect(tela.notasBaixas).toBeNull();
    expect(tela.consultores.every(({ visita }) => visita === null)).toBe(true);
  });
});
