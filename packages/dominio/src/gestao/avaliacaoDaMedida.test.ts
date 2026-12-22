import { describe, expect, it } from 'vitest';
import type { MedidaDoItem } from '../padroes/medidaDoItem.ts';
import { avaliarMedidas, erroDasMedidas } from './avaliacaoDaMedida.ts';

const ALTURA: MedidaDoItem = { forma: 'por_pasto', unidade: 'cm', alvo: { sentido: 'minimo', valor: 25 } };
const INVASORAS: MedidaDoItem = { forma: 'escala', unidade: '', alvo: { sentido: 'maximo', valor: 2 } };
const COCHO: MedidaDoItem = { forma: 'numero', unidade: 'cm', alvo: { sentido: 'minimo', valor: 30 } };
const uma = (valor: number) => [{ pastoId: null, valor }];
const resultado = (medida: MedidaDoItem | null, valor: number) =>
  avaliarMedidas({ medida, sugereAcao: 'nao' }, uma(valor)).medidas[0]?.resultado;

describe('SAA-267 · placar 5 · a medida contra o alvo', () => {
  it.each([
    [COCHO, 30, 'no_alvo'],
    [COCHO, 29.99, 'abaixo_do_alvo'],
    [INVASORAS, 2, 'no_alvo'],
    [INVASORAS, 3, 'acima_do_alvo'],
    [{ ...COCHO, alvo: null }, 1, 'sem_alvo'],
    [null, 1, 'sem_alvo'],
  ] as const)('compara no limite e fora dele', (medida, valor, esperado) => {
    expect(resultado(medida, valor)).toBe(esperado);
  });

  it('fora do alvo sugere Atenção, e a ação só quando a pergunta sugere ação', () => {
    expect(avaliarMedidas({ medida: COCHO, sugereAcao: 'sim' }, uma(20)).sugestao).toEqual({
      situacao: 'atencao',
      gerarAcao: true,
    });
    expect(avaliarMedidas({ medida: COCHO, sugereAcao: 'nao' }, uma(20)).sugestao).toEqual({
      situacao: 'atencao',
      gerarAcao: false,
    });
  });

  it('dentro do alvo, sem alvo ou sem medida não sugere nada', () => {
    const item = { medida: COCHO, sugereAcao: 'sim' } as const;
    expect(avaliarMedidas(item, uma(30)).sugestao).toBeNull();
    expect(avaliarMedidas(item, []).sugestao).toBeNull();
    expect(avaliarMedidas({ ...item, medida: { ...COCHO, alvo: null } }, uma(1)).sugestao).toBeNull();
  });

  it('avalia cada pasto; um fora do alvo basta para sugerir', () => {
    const avaliacao = avaliarMedidas({ medida: ALTURA, sugereAcao: 'sim' }, [
      { pastoId: 'pasto-2', valor: 28 },
      { pastoId: 'pasto-7', valor: 19 },
    ]);
    expect(avaliacao.medidas.map((medida) => medida.resultado)).toEqual(['no_alvo', 'abaixo_do_alvo']);
    expect(avaliacao.sugestao?.situacao).toBe('atencao');
  });

  it.each([
    [null, uma(1), 'item_sem_medida'],
    [COCHO, uma(-1), 'medida_invalida'],
    [COCHO, uma(Number.NaN), 'medida_invalida'],
    [INVASORAS, uma(6), 'medida_fora_da_escala'],
    [INVASORAS, uma(2.5), 'medida_fora_da_escala'],
    [ALTURA, uma(20), 'pasto_obrigatorio'],
    [COCHO, [...uma(1), ...uma(2)], 'medida_repetida'],
    [COCHO, uma(30), undefined],
    [ALTURA, [{ pastoId: 'p1', valor: 20 }], undefined],
    [null, [], undefined],
  ] as const)('confere as medidas antes de guardar', (medida, respondidas, esperado) => {
    expect(erroDasMedidas(medida, respondidas)?.codigo).toBe(esperado);
  });
});
