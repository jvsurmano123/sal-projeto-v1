import { describe, expect, it } from 'vitest';
import { CATEGORIAS_ANIMAIS } from '@central/dominio';
import type { LinhaDaCategoriaAnimal, LinhaDoEventoDaPagina, LinhaDoLoteDaPagina } from './linhas.ts';
import { mapearDadosDosLotes, situacoesDosLotes } from './lotes.ts';

function categorias(): ReadonlyArray<LinhaDaCategoriaAnimal> {
  return CATEGORIAS_ANIMAIS.map((codigo) => ({
    id: `cat-${codigo}`,
    codigo,
    nome: `Categoria ${codigo}`,
    ua_referencia: 1,
    padrao_versao: { estado: 'publicada', numero: 1 },
  }));
}

function lote(
  parcial: Partial<LinhaDoLoteDaPagina> & Pick<LinhaDoLoteDaPagina, 'id' | 'codigo' | 'nome'>,
): LinhaDoLoteDaPagina {
  return {
    local_tipo: 'pasto',
    local_id: 'pasto-1',
    situacao: 'ativo',
    criado_em: '2026-01-10T12:00:00.000Z',
    lote_composicao: [],
    lote_cocho: [],
    ...parcial,
  };
}

function evento(
  parcial: Partial<LinhaDoEventoDaPagina> & Pick<LinhaDoEventoDaPagina, 'id' | 'tipo'>,
): LinhaDoEventoDaPagina {
  return {
    dia_fato: '2026-11-20',
    registrado_em: '2026-11-20T10:00:00.000Z',
    autor_id: 'usuario-1',
    situacao: 'aceito',
    payload: {},
    corrige_evento_id: null,
    anula_evento_id: null,
    ...parcial,
  };
}

const PASTOS = [{ id: 'pasto-1', nome: 'Mata 02', retiro: { nome: 'Mata' } }];

const SUPLEMENTOS = [{ id: 'sup-1', nome: 'Mineral 80', consumo_referencia_g: 90 }];

describe('T-210 · lotes a partir do banco', () => {
  it('monta o lote com cabeças, UA, peso da última pesagem e consumo planejado', () => {
    const resultado = mapearDadosDosLotes({
      lotes: [
        lote({
          id: 'lote-1',
          codigo: 'L-0001',
          nome: 'Vacas paridas',
          lote_composicao: [
            {
              cabecas: 60,
              sexo: 'femea',
              era: '2020-01-01',
              peso_medio_kg: 450,
              peso_data: '2026-11-30',
              peso_estimado: false,
              categoria_animal: {
                id: 'cat-vaca_com_cria',
                codigo: 'vaca_com_cria',
                nome: 'Vaca com cria',
                ua_referencia: 1,
                padrao_versao: { estado: 'publicada', numero: 1 },
              },
              raca_fazenda: { nome: 'Nelore' },
              raca: null,
            },
          ],
          lote_cocho: [
            {
              categorias_atendidas: ['cat-vaca_com_cria'],
              cocho: { nome: 'Cocho 1' },
              suplemento_id: 'sup-1',
            },
          ],
        }),
        lote({ id: 'lote-2', codigo: 'L-0002', nome: 'Encerrado', situacao: 'encerrado' }),
      ],
      pastos: PASTOS,
      categorias: categorias(),
      suplementos: SUPLEMENTOS,
      eventos: [],
      encerrados: 1,
    });

    expect(resultado.lotes).toHaveLength(1);
    expect(resultado.lotes[0]).toMatchObject({
      id: 'L-0001',
      nome: 'Vacas paridas',
      retiro: 'Mata',
      pasto: 'Mata 02',
      cabecas: 60,
      ua: 60,
      uaEstimada: 'nao',
      pesoKg: 450,
      pesagemEm: '30/11',
      suplemento: 'Mineral 80',
      metaGramas: 90,
    });
    expect(resultado.consumoTotalKgDia).toBeCloseTo(5.4, 5);
    expect(resultado.encerrados).toBe(1);
  });

  it('mostra sem pesagem quando nenhuma linha tem peso', () => {
    const resultado = mapearDadosDosLotes({
      lotes: [
        lote({
          id: 'lote-1',
          codigo: 'L-0001',
          nome: 'Touros',
          lote_composicao: [
            {
              cabecas: 4,
              sexo: 'macho',
              era: '2019-01-01',
              peso_medio_kg: null,
              peso_data: null,
              peso_estimado: false,
              categoria_animal: {
                id: 'cat-touro',
                codigo: 'touro',
                nome: 'Touro',
                ua_referencia: 1.2,
                padrao_versao: { estado: 'publicada', numero: 1 },
              },
              raca_fazenda: null,
              raca: null,
            },
          ],
        }),
      ],
      pastos: PASTOS,
      categorias: categorias(),
      suplementos: SUPLEMENTOS,
      eventos: [],
      encerrados: 0,
    });

    expect(resultado.lotes[0]?.pesoKg).toBeNull();
    expect(resultado.lotes[0]?.pesagemEm).toBeNull();
    expect(resultado.lotes[0]?.uaEstimada).toBe('sim');
  });
});

describe('D-206 · situação do lote pelo livro de eventos', () => {
  it('marca com problema o lote com evento em revisão', () => {
    const situacoes = situacoesDosLotes(
      [lote({ id: 'lote-1', codigo: 'L-0001', nome: 'Garrotes' })],
      [evento({ id: 'e1', tipo: 'morte', situacao: 'em_revisao', payload: { loteId: 'lote-1' } })],
    );
    expect(situacoes.get('lote-1')).toBe('com-problema');
  });

  it('marca reversão pendente o lote aguardando aprovação', () => {
    const situacoes = situacoesDosLotes(
      [lote({ id: 'lote-1', codigo: 'L-0001', nome: 'Garrotes' })],
      [evento({ id: 'e1', tipo: 'transferencia', situacao: 'aguardando_aprovacao', payload: { loteId: 'lote-1' } })],
    );
    expect(situacoes.get('lote-1')).toBe('reversao-pendente');
  });

  it('C4 · a transferência rejeitada e já reenviada não deixa o lote com problema para sempre', () => {
    const rejeitada = evento({ id: 'e1', tipo: 'transferencia', situacao: 'rejeitado', payload: { loteId: 'lote-1' } });
    const lotes = [lote({ id: 'lote-1', codigo: 'L-0001', nome: 'Garrotes' })];
    expect(situacoesDosLotes(lotes, [rejeitada]).get('lote-1')).toBe('com-problema');
    const reenvio = evento({
      id: 'e2',
      tipo: 'transferencia',
      situacao: 'aguardando_aprovacao',
      payload: { loteId: 'lote-1' },
      corrige_evento_id: 'e1',
    });
    expect(situacoesDosLotes(lotes, [rejeitada, reenvio]).get('lote-1')).toBe('reversao-pendente');
  });
});
