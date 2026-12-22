import { describe, expect, it } from 'vitest';
import {
  itemComMedida,
  lerNumeroDaMedida,
  medidaCompleta,
  medidaDoItem,
  textoDaMedida,
  textoDoAlvo,
  textosDoTipo,
  TIPO_SEM_MEDIDA,
  type MedidaDoItem,
} from './medidaDoItem.ts';
import type { ItemDoRoteiroDeVisita } from './padroesDocumentais.ts';
import { validarPadraoDocumental } from './validacaoDosPadroesDocumentais.ts';

const ITEM: ItemDoRoteiroDeVisita = {
  id: 'espaco-cocho',
  pergunta: 'Espaço de cocho (cm/cabeça)',
  tipo: 'Número · alvo',
  detalheDoTipo: 'Número · alvo ≥ 30',
  marca: '',
  sugereAcao: 'sim',
  fotoObrigatoria: 'nao',
  recomendacaoLigada: '',
};
const CM: MedidaDoItem = { forma: 'numero', unidade: 'cm', alvo: { sentido: 'minimo', valor: 30 } };

describe('SAA-267 · placar 5 · a medida do item do roteiro', () => {
  it.each<[string, Partial<ItemDoRoteiroDeVisita>, MedidaDoItem | null]>([
    ['número com alvo', {}, { ...CM, unidade: 'cm/cabeça' }],
    [
      'número por pasto',
      { pergunta: 'Altura do pasto', tipo: 'Número (cm) · por pasto', detalheDoTipo: 'Número (cm) · por pasto' },
      { forma: 'por_pasto', unidade: 'cm', alvo: null },
    ],
    [
      'escala',
      { pergunta: 'Invasoras', tipo: 'Escala 0–5', detalheDoTipo: 'Escala 0–5' },
      { forma: 'escala', unidade: '', alvo: null },
    ],
    ['sem medida', { tipo: TIPO_SEM_MEDIDA, detalheDoTipo: TIPO_SEM_MEDIDA }, null],
    ['texto desconhecido', { tipo: 'Texto livre', detalheDoTipo: 'Texto livre' }, null],
  ])('traduz os textos da versão 1: %s', (_, troca, esperada) => {
    expect(medidaDoItem({ ...ITEM, ...troca })).toEqual(esperada);
  });

  it('o dado estruturado manda sobre os textos, inclusive quando diz que não há medida', () => {
    expect(medidaDoItem({ ...ITEM, medida: CM })).toEqual(CM);
    expect(medidaDoItem({ ...ITEM, medida: null })).toBeNull();
  });

  it.each<MedidaDoItem | null>([
    null,
    CM,
    { forma: 'por_pasto', unidade: 'cm', alvo: { sentido: 'minimo', valor: 22.5 } },
    { forma: 'escala', unidade: '', alvo: { sentido: 'maximo', valor: 2 } },
    { forma: 'numero', unidade: 'kg', alvo: { sentido: 'maximo', valor: 1500 } },
  ])('quem só lê os textos chega à mesma medida: %j', (medida) => {
    const novo = itemComMedida({ ...ITEM, pergunta: 'Pergunta' }, medida);
    expect(novo.medida).toEqual(medida);
    expect(medidaDoItem({ ...novo, medida: undefined })).toEqual(medida);
    expect(textosDoTipo(medida).detalheDoTipo.startsWith(textosDoTipo(medida).tipo)).toBe(true);
  });

  it.each([
    ['22,5', 22.5],
    ['22.5', 22.5],
    [' 0 ', 0],
    ['1,234', null],
    ['-1', null],
    ['', null],
    ['100000', null],
    ['abc', null],
  ])('lê o número digitado %j', (digitado, valor) => {
    expect(lerNumeroDaMedida(digitado)).toBe(valor);
  });

  it('escreve a medida e o alvo em português', () => {
    const escala: MedidaDoItem = { forma: 'escala', unidade: '', alvo: { sentido: 'maximo', valor: 2 } };
    expect(textoDaMedida(CM, 22.5)).toBe('22,5 cm');
    expect(textoDaMedida(escala, 1)).toBe('Nível 1');
    expect(textoDoAlvo(CM)).toBe('Alvo: 30 cm ou mais');
    expect(textoDoAlvo(escala)).toBe('Alvo: nível 2 ou menos');
    expect(textoDoAlvo({ ...CM, alvo: null })).toBeNull();
    expect(textoDoAlvo(null)).toBeNull();
  });

  it('recusa publicar medida sem unidade ou com alvo fora da escala', () => {
    expect(medidaCompleta({ ...CM, unidade: ' ' })).toBe(false);
    expect(medidaCompleta({ forma: 'escala', unidade: '', alvo: { sentido: 'maximo', valor: 6 } })).toBe(false);
    const roteiro = (medida: MedidaDoItem) =>
      validarPadraoDocumental({
        tipo: 'roteiro_visita',
        tiposDeResposta: [],
        secoes: [{ id: 'cocho', titulo: 'Cocho', itens: [{ ...ITEM, medida }] }],
      });
    expect(roteiro(CM).ok).toBe(true);
    expect(roteiro({ ...CM, unidade: '' })).toEqual({
      ok: false,
      erro: { codigo: 'medida_incompleta', id: 'espaco-cocho' },
    });
  });
});
