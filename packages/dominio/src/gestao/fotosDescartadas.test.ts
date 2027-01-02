import { describe, expect, it } from 'vitest';
import { fotosNoCelular } from './fotosDoRelatorio.ts';
import {
  comUmaRespostaPorPergunta,
  PERGUNTA_SEM_TEXTO,
  respostaDoItem,
  roteiroComRespostas,
  roteiroSalvo,
  type ItemDoRoteiro,
} from './roteiroDaVisita.ts';

type Fotos = Pick<ItemDoRoteiro, 'quantidadeDeFotos' | 'fotosDescartadas'>;

function resposta(minuto: number, fotos: Fotos, mudancas: Partial<ItemDoRoteiro> = {}): ItemDoRoteiro {
  const em = new Date(Date.UTC(2026, 11, 21, 12, minuto)).toISOString();
  return {
    item: PERGUNTA_SEM_TEXTO,
    resposta: 'ok',
    observacao: '',
    doCelular: { itemId: 'cocho', fotoRef: null, em },
    ...fotos,
    ...mudancas,
  };
}

const COM_FOTO = resposta(10, { quantidadeDeFotos: 1 }, { resposta: 'problema', observacao: 'Sobra velha' });
const OUTRA_FOTO = resposta(20, { quantidadeDeFotos: 1 });
const DESCONTO = resposta(9, { quantidadeDeFotos: 0, fotosDescartadas: 1 });

const quantas = (roteiro: ReadonlyArray<ItemDoRoteiro>) =>
  roteiro.map((item) => respostaDoItem(item)?.quantidadeDeFotos ?? null);
const emCadeia = (itens: ReadonlyArray<ItemDoRoteiro>) =>
  itens.reduce<ReadonlyArray<ItemDoRoteiro>>((guardado, item) => comUmaRespostaPorPergunta([...guardado, item]), []);

const ORDENS = [
  ['foto, desconto, foto', [COM_FOTO, DESCONTO, OUTRA_FOTO]],
  ['desconto primeiro', [DESCONTO, COM_FOTO, OUTRA_FOTO]],
  ['desconto por último', [OUTRA_FOTO, COM_FOTO, DESCONTO]],
] as const;

describe('SAA-267 · foto descartada sai da conta', () => {
  it.each(ORDENS)('a conta é a mesma de uma vez ou em cadeia: %s', (_, itens) => {
    expect(quantas(comUmaRespostaPorPergunta(itens))).toEqual([1]);
    expect(quantas(emCadeia(itens))).toEqual([1]);
    expect(fotosNoCelular(emCadeia(itens), [])).toBe(1);
  });

  it('desconto que chega antes da foto vale quando ela chega, e nunca fica negativo', () => {
    const soODesconto = emCadeia([DESCONTO]);
    expect(quantas(soODesconto)).toEqual([0]);
    const completo = emCadeia([DESCONTO, COM_FOTO]);
    expect(quantas(completo)).toEqual([0]);
    expect(completo).toMatchObject([{ resposta: 'problema', observacao: 'Sobra velha' }]);
  });

  it('sem a chave a conta continua como era', () => {
    expect(quantas(emCadeia([COM_FOTO, OUTRA_FOTO]))).toEqual([2]);
    expect(quantas([resposta(1, {})])).toEqual([null]);
  });

  it('gravar no computador conserva o desconto para a foto que ainda vai chegar', () => {
    const doComputador = { itemId: 'cocho', situacao: 'ok', medidas: [], observacao: '' } as const;
    const respondido = roteiroComRespostas([DESCONTO], [doComputador], '2026-12-21T15:00:00Z');
    expect(quantas(comUmaRespostaPorPergunta([...respondido, COM_FOTO]))).toEqual([0]);
  });

  it('tela aberta antes do desconto não devolve a foto à conta', () => {
    const naTela = emCadeia([OUTRA_FOTO, COM_FOTO]);
    const guardado = emCadeia([OUTRA_FOTO, COM_FOTO, resposta(8, { quantidadeDeFotos: 1 }), DESCONTO, DESCONTO]);
    expect(quantas(roteiroSalvo(guardado, naTela))).toEqual([1]);
  });
});
