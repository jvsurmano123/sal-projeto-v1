import type { CofreDoCampo } from '@central/aplicacao';
import { esquemaDoLancamentoDoCampo } from '@central/contratos';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { abrir, esperarNaFila, I } from '../../rotina/testes/apoio.ts';
import {
  consultor,
  desligarGps,
  ligarGps,
  pacoteDaVisita,
  pergunta,
  preparoCru,
  publicada,
  VERSAO_1,
  VERSAO_2,
} from './preparoDeTeste.ts';

const clicar = (nome: string | RegExp) => fireEvent.click(screen.getByRole('button', { name: nome }));
const escolher = (nome: string) => fireEvent.click(screen.getByRole('radio', { name: nome }));
const preencher = (rotulo: string, valor: string) =>
  fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } });

async function chegar(opcoes: Parameters<typeof pacoteDaVisita>[0] = { preparo: preparoCru() }) {
  const aberta = await abrir('visita/nova', {
    usuario: consultor('consultor_responsavel'),
    pacote: pacoteDaVisita(opcoes),
  });
  fireEvent.click(await screen.findByRole('button', { name: 'Fazer check-in' }));
  await screen.findByRole('button', { name: 'Ir para a saída' });
  return aberta;
}

async function ultimoDaFila(cofre: CofreDoCampo, quantidade: number) {
  const lancamento = (await esperarNaFila(cofre, quantidade)).at(-1);
  expect(esquemaDoLancamentoDoCampo.safeParse(lancamento).error?.issues ?? []).toEqual([]);
  return lancamento;
}

beforeEach(ligarGps);
afterEach(() => {
  cleanup();
  window.localStorage.clear();
  desligarGps();
});

describe('SAA-267 · placar 3 · versão do roteiro na visita do celular', () => {
  it('fixa na chegada a versão que vale, e a publicação nova não muda as perguntas', async () => {
    const { cofre } = await chegar();
    expect(await ultimoDaFila(cofre, 1)).toMatchObject({ payload: { roteiroVersaoId: VERSAO_1 } });
    const nova = publicada(VERSAO_2, '2026-12-03T10:00:00Z', [pergunta('nova', 'Pergunta nova')]);
    const atual = preparoCru();
    const pacote = pacoteDaVisita({
      preparo: { ...atual, geradoEm: '2026-12-03T15:00:00Z', roteiros: [...atual.roteiros, nova] },
      doPacote: [pergunta('nova', 'Pergunta nova')],
    });
    await cofre.guardarPacote({ ...pacote, geradoEm: '2026-12-03T15:00:00.000Z' });
    expect(await screen.findByText('Baixado em 03/12 às 11:00')).toBeDefined();
    expect(screen.getByRole('button', { name: /Espaço de cocho/ })).toBeDefined();
    expect(screen.queryByText('Pergunta nova')).toBeNull();
  });

  it('sem roteiro publicado avisa e a observação continua disponível', async () => {
    const { cofre } = await chegar({ preparo: preparoCru({ roteiros: [] }), doPacote: [] });
    expect(
      screen.getByText('Ainda não há roteiro publicado nos Padrões Máxima. Registre observações e fotos.'),
    ).toBeDefined();
    fireEvent.change(screen.getByRole('textbox', { name: 'Observação' }), { target: { value: 'Tudo em ordem' } });
    clicar('Salvar observação');
    expect(await ultimoDaFila(cofre, 2)).toMatchObject({ tipo: 'observacao' });
  });

  it('sem o preparo usa o roteiro do pacote e não inventa a versão', async () => {
    const { cofre } = await chegar({});
    expect(screen.getByRole('button', { name: /Espaço de cocho/ })).toBeDefined();
    expect((await ultimoDaFila(cofre, 1))?.payload).not.toHaveProperty('roteiroVersaoId');
  });
});

describe('SAA-267 · placares 4, 5, 6 e 13 · item do roteiro no celular', () => {
  it('grava número com vírgula, observação e quantidade de fotos', async () => {
    const { cofre } = await chegar();
    clicar(/Espaço de cocho/);
    expect(screen.getByText('Alvo: 30 cm ou mais')).toBeDefined();
    preencher('Quanto mediu?', '22,5');
    preencher('O que você viu (opcional)', ' Disputa de manhã ');
    escolher('Problema');
    clicar('Salvar item');
    expect(await ultimoDaFila(cofre, 2)).toMatchObject({
      payload: {
        itemId: 'espaco',
        situacao: 'problema',
        medidas: [{ pastoId: null, valor: 22.5 }],
        observacao: 'Disputa de manhã',
        quantidadeDeFotos: 0,
      },
    });
  });

  it('fora do alvo sugere e não impõe; no alvo não sugere', async () => {
    const { cofre } = await chegar();
    clicar(/Espaço de cocho/);
    preencher('Quanto mediu?', '30');
    expect(screen.queryByText('Abaixo do alvo')).toBeNull();
    preencher('Quanto mediu?', '29,9');
    expect(screen.getByText('Abaixo do alvo')).toBeDefined();
    expect(screen.getByText('Fora do alvo. Sugestão: marcar Atenção e gerar uma ação. Você decide.')).toBeDefined();
    expect(screen.getByRole('radio', { name: 'Atenção' }).getAttribute('aria-checked')).toBe('false');
    escolher('Ok');
    clicar('Salvar item');
    expect(await ultimoDaFila(cofre, 2)).toMatchObject({ tipo: 'roteiro_item', payload: { situacao: 'ok' } });
  });

  it('aceitar a sugestão marca Atenção', async () => {
    await chegar();
    clicar(/Espaço de cocho/);
    preencher('Quanto mediu?', '10');
    clicar('Marcar Atenção');
    expect(screen.getByRole('radio', { name: 'Atenção' }).getAttribute('aria-checked')).toBe('true');
  });

  it('número que não dá para ler não é salvo', async () => {
    await chegar();
    clicar(/Espaço de cocho/);
    escolher('Ok');
    preencher('Quanto mediu?', '22 cm');
    expect(screen.getByRole('button', { name: /Confira a medida/ }).getAttribute('aria-disabled')).toBe('true');
  });

  it('escala e item sem alvo não sugerem nada', async () => {
    const { cofre } = await chegar();
    clicar(/Invasoras/);
    escolher('5');
    expect(screen.queryByRole('region', { name: 'Sugestão' })).toBeNull();
    escolher('Ok');
    clicar('Salvar item');
    expect(await ultimoDaFila(cofre, 2)).toMatchObject({ payload: { medidas: [{ pastoId: null, valor: 5 }] } });
  });

  it('mede mais de um pasto e avisa só o que ficou abaixo', async () => {
    const { cofre } = await chegar();
    clicar(/Altura do pasto/);
    preencher('Pasto medido', I.pastoBuriti);
    preencher('Medir outro pasto', I.pastoIpe);
    const grupo = within(screen.getByRole('group', { name: 'Quanto mediu?' }));
    const [primeiro, segundo] = grupo.getAllByRole('textbox');
    if (primeiro === undefined || segundo === undefined) throw new Error('faltou o campo do pasto');
    fireEvent.change(primeiro, { target: { value: '28' } });
    fireEvent.change(segundo, { target: { value: '19,5' } });
    expect(screen.getAllByText('Abaixo do alvo')).toHaveLength(1);
    escolher('Atenção');
    clicar('Salvar item');
    expect(await ultimoDaFila(cofre, 2)).toMatchObject({
      payload: {
        medidas: [
          { pastoId: I.pastoBuriti, valor: 28 },
          { pastoId: I.pastoIpe, valor: 19.5 },
        ],
      },
    });
  });

  it('responder de novo abre com o que foi respondido, troca e avisa; vazio limpa', async () => {
    const { cofre } = await chegar();
    clicar(/Espaço de cocho/);
    preencher('Quanto mediu?', '22,5');
    preencher('O que você viu (opcional)', 'Disputa');
    escolher('Problema');
    clicar('Salvar item');
    const primeira = await ultimoDaFila(cofre, 2);
    expect(screen.queryByText('Resposta trocada. Vale a última.')).toBeNull();
    await waitFor(() => {
      expect(screen.queryByLabelText('Quanto mediu?')).toBeNull();
    });
    clicar(/Espaço de cocho/);
    expect(screen.getByLabelText('Quanto mediu?')).toHaveProperty('value', '22,5');
    preencher('O que você viu (opcional)', '');
    escolher('Ok');
    clicar('Salvar item');
    const segunda = await ultimoDaFila(cofre, 3);
    expect(await screen.findByText('Resposta trocada. Vale a última.')).toBeDefined();
    expect(segunda).toMatchObject({ payload: { situacao: 'ok', observacao: '' } });
    const horas = [primeira, segunda].map((item) => (item?.tipo === 'roteiro_item' ? Date.parse(item.payload.em) : 0));
    expect(horas[1]).toBeGreaterThan(horas[0] ?? Infinity);
    expect(screen.getByRole('button', { name: /Espaço de cocho/ }).textContent).toContain('Ok');
    expect(screen.getByText('1 de 4')).toBeDefined();
  });

  it('observação longa demais usa o aviso do limite', async () => {
    await chegar();
    clicar(/Cocho limpo/);
    escolher('Ok');
    preencher('O que você viu (opcional)', 'a'.repeat(2012));
    expect(screen.getByText('Passou 12 letras do limite de 2.000. Encurte para salvar.')).toBeDefined();
    expect(screen.getByRole('button', { name: /Encurte o texto/ }).getAttribute('aria-disabled')).toBe('true');
  });
});
