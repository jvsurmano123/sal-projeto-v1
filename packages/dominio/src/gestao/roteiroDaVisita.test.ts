import { describe, expect, it } from 'vitest';
import {
  comPerguntasEscritas,
  comUmaRespostaPorPergunta,
  PERGUNTA_SEM_TEXTO,
  roteiroAMostrar,
  roteiroSalvo,
  type ItemDoRoteiro,
} from './roteiroDaVisita.ts';

const DO_ESCRITORIO: ItemDoRoteiro = { item: 'Aguadas', resposta: null, observacao: '' };

function doCelular(itemId: string, em: string, mudancas: Partial<ItemDoRoteiro> = {}): ItemDoRoteiro {
  const origem = { itemId, fotoRef: null, em };
  return { item: PERGUNTA_SEM_TEXTO, resposta: 'ok', observacao: '', doCelular: origem, ...mudancas };
}

const CEDO = '2026-12-09T09:00:00-04:00';
const TARDE = '2026-12-09T14:00:00Z';

describe('T-104 · roteiro respondido no celular', () => {
  it('a mesma pergunta respondida duas vezes vale pela resposta mais recente, em qualquer ordem de chegada', () => {
    const primeira = doCelular('cocho', CEDO, { observacao: 'Vista no escritório' });
    const ultima = doCelular('cocho', TARDE, { resposta: 'problema' });
    const esperado = [DO_ESCRITORIO, { ...ultima, observacao: 'Vista no escritório' }];
    expect(comUmaRespostaPorPergunta([primeira, DO_ESCRITORIO, ultima])).toEqual(esperado);
    expect(comUmaRespostaPorPergunta([DO_ESCRITORIO, ultima, primeira])).toEqual(esperado);
  });

  it('usa o texto que valia no dia da resposta e, sem ele, o da versão mais antiga que tem a pergunta', () => {
    const versoes = [
      { valeDesde: Date.parse('2026-12-10T00:00:00Z'), perguntas: new Map([['cocho', 'Texto novo']]) },
      { valeDesde: Date.parse('2026-12-01T00:00:00Z'), perguntas: new Map([['cocho', 'Cocho limpo']]) },
      { valeDesde: Date.parse('2026-12-20T00:00:00Z'), perguntas: new Map([['agua', 'Água limpa']]) },
    ];
    const itens = [doCelular('cocho', CEDO), doCelular('agua', CEDO), DO_ESCRITORIO];
    expect(comPerguntasEscritas(itens, versoes).map(({ item }) => item)).toEqual([
      'Cocho limpo',
      'Água limpa',
      'Aguadas',
    ]);
  });

  it('pergunta sem texto conhecido ou em branco mostra uma frase, nunca o código', () => {
    const versoes = [{ valeDesde: 0, perguntas: new Map([['em-branco', ' ']]) }];
    const itens = [doCelular('codigo-x', CEDO), doCelular('em-branco', CEDO)];
    expect(comPerguntasEscritas(itens, versoes).map(({ item }) => item)).toEqual([
      PERGUNTA_SEM_TEXTO,
      PERGUNTA_SEM_TEXTO,
    ]);
  });

  it('salvar no computador não apaga a resposta do celular que a tela não tinha', () => {
    const lida = doCelular('cocho', CEDO);
    const chegouDepois = doCelular('agua', TARDE, { resposta: 'problema' });
    const editada = { ...lida, observacao: 'Limpar', item: 'Cocho limpo' };
    const respondida: ItemDoRoteiro = { ...DO_ESCRITORIO, resposta: 'ok' };
    expect(roteiroSalvo([DO_ESCRITORIO, lida, chegouDepois], [respondida, editada])).toEqual([
      respondida,
      editada,
      chegouDepois,
    ]);
  });

  it('a resposta nova do celular na mesma pergunta fica junto da observação escrita no computador', () => {
    const nova = doCelular('cocho', TARDE, { resposta: 'problema' });
    const editada = doCelular('cocho', CEDO, { observacao: 'Limpar amanhã' });
    expect(roteiroSalvo([nova], [editada])).toEqual([{ ...nova, observacao: 'Limpar amanhã' }]);
  });

  it('a observação do celular e a do computador ficam as duas, sem repetir ao salvar de novo', () => {
    const nova = doCelular('cocho', TARDE, { resposta: 'problema', observacao: 'Cocho vazio' });
    const editada = doCelular('cocho', CEDO, { observacao: 'Limpar amanhã' });
    const juntas = [{ ...nova, observacao: 'Cocho vazio\nLimpar amanhã' }];
    const salvo = roteiroSalvo([nova], [editada]);
    expect(salvo).toEqual(juntas);
    expect(roteiroSalvo(salvo, [editada])).toEqual(juntas);
    expect(roteiroSalvo(salvo, salvo)).toEqual(juntas);
  });

  it('um texto contido em outro não é tomado por repetido', () => {
    const nova = doCelular('cocho', TARDE, { observacao: 'Não limpar' });
    const [salvo] = roteiroSalvo([nova], [doCelular('cocho', CEDO, { observacao: 'limpar' })]);
    expect(salvo?.observacao).toBe('Não limpar\nlimpar');
  });

  it('sem observação escrita no computador, a resposta nova do celular fica como chegou', () => {
    const nova = doCelular('cocho', TARDE, { resposta: 'problema', observacao: 'Já anotado' });
    expect(roteiroSalvo([nova], [doCelular('cocho', CEDO)])).toEqual([nova]);
  });
});

describe('SAA-263 · o roteiro que aparece', () => {
  it('com resposta do celular, some só o item do escritório sem resposta e sem observação', () => {
    const respondido: ItemDoRoteiro = { ...DO_ESCRITORIO, item: 'Cercas', resposta: 'ok' };
    const anotado: ItemDoRoteiro = { ...DO_ESCRITORIO, item: 'Estoque', observacao: 'Conferir' };
    const emBranco: ItemDoRoteiro = { ...DO_ESCRITORIO, item: 'Sanitário', observacao: ' ' };
    const noCelular = doCelular('cocho', CEDO);
    const semResposta = doCelular('agua', CEDO, { resposta: null });
    expect(roteiroAMostrar([DO_ESCRITORIO, respondido, anotado, emBranco, noCelular, semResposta])).toEqual([
      respondido,
      anotado,
      noCelular,
      semResposta,
    ]);
  });

  it('sem resposta do celular nada muda', () => {
    const semResposta = [DO_ESCRITORIO, doCelular('agua', CEDO, { resposta: null })];
    expect(roteiroAMostrar([DO_ESCRITORIO])).toEqual([DO_ESCRITORIO]);
    expect(roteiroAMostrar(semResposta)).toEqual(semResposta);
  });
});
