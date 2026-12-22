import {
  criarPadroesDocumentaisEmMemoria,
  criarRelogioEmMemoria,
  padroesDocumentaisNaVersao1,
  type PadroesDocumentaisEmMemoria,
} from '@central/aplicacao/testes';
import { falha, versaoVigente, type ConteudoDoRoteiroDeVisita } from '@central/dominio';
import { cleanup, createEvent, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { abrirComoPapel, AGORA_DE_TESTE, CENTRAL_COMPLETA, CONSULTOR_DE_TESTE } from '../../../app/cenarioDeTeste';

function criarPadroes(iniciais = padroesDocumentaisNaVersao1()) {
  return criarPadroesDocumentaisEmMemoria({
    autor: { id: CONSULTOR_DE_TESTE.usuarioId, vinculos: [], equipeMaxima: ['diretoria_tecnica'] },
    relogio: criarRelogioEmMemoria(AGORA_DE_TESTE),
    iniciais,
  });
}

function abrir(padroesDocumentais: PadroesDocumentaisEmMemoria) {
  const { casosDeUso } = abrirComoPapel('diretoria_tecnica', '/padroes/roteiro-de-visita', {
    flags: CENTRAL_COMPLETA,
    padroesDocumentais,
  });
  let ultimo = 0;
  vi.spyOn(casosDeUso.gestao, 'novoId').mockImplementation(() => {
    ultimo += 1;
    return `id-${String(ultimo)}`;
  });
}

async function abrirRascunho(padroes = criarPadroes()) {
  abrir(padroes);
  clicar(await screen.findByRole('button', { name: 'Criar rascunho v2' }));
  return padroes;
}

function clicar(alvo: string | HTMLElement) {
  fireEvent.click(typeof alvo === 'string' ? screen.getByRole('button', { name: alvo }) : alvo);
}

function escrever(rotulo: string, valor: string) {
  fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } });
}

function perguntasDe(secao: string) {
  const lista = within(screen.getByRole('list', { name: `Perguntas de ${secao}` }));
  return lista
    .queryAllByRole('button', { name: /^Subir: / })
    .map((botao) => botao.getAttribute('aria-label')?.replace('Subir: ', ''));
}

function publicado(padroes: PadroesDocumentaisEmMemoria): ConteudoDoRoteiroDeVisita {
  const documento = padroes.documento('roteiro_visita');
  const conteudo = documento === undefined ? undefined : versaoVigente(documento)?.conteudo;
  if (conteudo?.tipo !== 'roteiro_visita') throw new Error('sem roteiro publicado');
  return conteudo;
}

async function publicar() {
  clicar('Publicar v2');
  expect(await screen.findByText('Versão publicada.')).toBeTruthy();
}

function publicarDesligado() {
  return screen.getByRole('button', { name: 'Publicar v2' }).hasAttribute('disabled');
}

const COCHO = '1 · Cocho e suplemento';
const PASTAGEM = '2 · Pastagem';
const LIMPO = 'Cocho limpo e sem sobra velha';
const ESPACO = 'Espaço de cocho por cabeça (cm)';
const ALTURA = 'Altura do pasto na entrada e na saída';
const INVASORAS = 'Invasoras (nível 0 a 5)';

function criarAguadas() {
  clicar('Nova seção');
  fireEvent.change(screen.getAllByLabelText('Nome da seção').at(-1) ?? document.body, { target: { value: 'Aguadas' } });
  clicar('Nova pergunta em Aguadas');
  escrever('Pergunta', 'Vazão da aguada');
  escrever('Tipo de resposta', 'por_pasto');
  escrever('Unidade', 'L/h');
  escrever('Alvo', 'minimo');
  escrever('Valor do alvo', '22,5');
  clicar(screen.getByLabelText('Foto obrigatória'));
  clicar(screen.getByLabelText('Sugere ação quando fora do alvo'));
}

beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('SAA-267 · placar 7 · criar, ordenar e tirar', () => {
  it('cria seção e pergunta com tipo, unidade, alvo e foto, e publica a medida estruturada', async () => {
    const padroes = await abrirRascunho();
    criarAguadas();
    expect(screen.getByText('Alvo: 22,5 L/h ou mais')).toBeTruthy();
    await publicar();
    const secao = publicado(padroes).secoes.at(-1);
    expect(secao).toMatchObject({ id: 'secao-id-1', titulo: 'Aguadas' });
    expect(secao?.itens).toEqual([
      {
        id: 'pergunta-id-2',
        pergunta: 'Vazão da aguada',
        tipo: 'Número (L/h) · por pasto',
        detalheDoTipo: 'Número (L/h) · por pasto · alvo ≥ 22,5',
        marca: 'Foto obrigatória · Gera ação se < 22,5',
        sugereAcao: 'sim',
        fotoObrigatoria: 'sim',
        recomendacaoLigada: '',
        medida: { forma: 'por_pasto', unidade: 'L/h', alvo: { sentido: 'minimo', valor: 22.5 } },
      },
    ]);
  });

  it('placar 5 · as perguntas da versão 1 saem publicadas com a medida estruturada', async () => {
    const padroes = await abrirRascunho();
    criarAguadas();
    await publicar();
    const roteiro = publicado(padroes);
    const itens = roteiro.secoes.flatMap((secao) => secao.itens);
    expect(itens.map(({ medida }) => medida)).toEqual([
      null,
      { forma: 'numero', unidade: 'cm', alvo: { sentido: 'minimo', valor: 30 } },
      { forma: 'por_pasto', unidade: 'cm', alvo: null },
      { forma: 'escala', unidade: '', alvo: null },
      { forma: 'por_pasto', unidade: 'L/h', alvo: { sentido: 'minimo', valor: 22.5 } },
    ]);
  });

  it('ordena pelos botões, muda de seção na ponta, avisa onde ficou e mantém o foco', async () => {
    const padroes = await abrirRascunho();
    clicar(`Subir: ${ESPACO}`);
    expect(perguntasDe(COCHO)).toEqual([ESPACO, LIMPO]);
    clicar(`Descer: ${LIMPO}`);
    expect(perguntasDe(COCHO)).toEqual([ESPACO]);
    expect(perguntasDe(PASTAGEM)).toEqual([LIMPO, ALTURA, INVASORAS]);
    expect(screen.getByText(`${LIMPO}: 1 de 3 em ${PASTAGEM}.`)).toBeTruthy();
    expect(document.activeElement?.getAttribute('aria-label')).toBe(`Descer: ${LIMPO}`);
    clicar(`Subir: ${PASTAGEM}`);
    expect(screen.getByRole('button', { name: `Subir: ${PASTAGEM}` }).getAttribute('aria-disabled')).toBe('true');
    await publicar();
    expect(publicado(padroes).secoes.map(({ id, itens }) => [id, itens.map((item) => item.id)])).toEqual([
      ['pastagem', ['cocho-limpo', 'altura-pasto', 'invasoras']],
      ['cocho', ['espaco-cocho']],
    ]);
  });

  it('ordena arrastando a alça até outra pergunta ou seção', async () => {
    await abrirRascunho();
    const arrastar = (id: string, sobre: HTMLElement) => {
      const alca = document.querySelector(`[data-alca="${id}"]`) ?? document.body;
      const pegar = createEvent.dragStart(alca);
      Object.defineProperty(pegar, 'dataTransfer', { value: { setData: vi.fn() } });
      fireEvent(alca, pegar);
      fireEvent.drop(sobre);
    };
    arrastar('cocho-limpo', screen.getByRole('button', { name: `Subir: ${INVASORAS}` }));
    expect(perguntasDe(PASTAGEM)).toEqual([ALTURA, LIMPO, INVASORAS]);
    arrastar('invasoras', screen.getByRole('group', { name: `Seção: ${COCHO}` }));
    expect(perguntasDe(COCHO)).toEqual([ESPACO, INVASORAS]);
  });

  it('tira pergunta e seção, desfaz com o mesmo id, e a pergunta criada depois ganha id novo', async () => {
    const padroes = await abrirRascunho();
    clicar('Nova pergunta em 2 · Pastagem');
    escrever('Pergunta', 'Provisória');
    clicar('Tirar do roteiro');
    expect(perguntasDe(PASTAGEM)).toEqual([ALTURA, INVASORAS]);
    clicar('Desfazer');
    expect(perguntasDe(PASTAGEM)).toEqual([ALTURA, INVASORAS, 'Provisória']);
    clicar('Tirar do roteiro');
    clicar('Nova pergunta em 2 · Pastagem');
    escrever('Pergunta', 'Provisória');
    clicar(`Tirar do roteiro: ${COCHO}`);
    expect(screen.queryByRole('list', { name: `Perguntas de ${COCHO}` })).toBeNull();
    await publicar();
    expect(publicado(padroes).secoes.flatMap(({ itens }) => itens.map(({ id }) => id))).toEqual([
      'altura-pasto',
      'invasoras',
      'pergunta-id-2',
    ]);
  });
});

describe('SAA-267 · placar 7 · o que falta aparece ao lado do campo', () => {
  it('seção sem nome ou sem pergunta não publica', async () => {
    await abrirRascunho();
    clicar('Nova seção');
    expect(document.activeElement).toBe(screen.getAllByLabelText('Nome da seção').at(-1));
    expect(screen.getByText('Escreva o nome da seção.')).toBeTruthy();
    expect(screen.getByText('Seção sem pergunta. Crie uma pergunta ou tire a seção.')).toBeTruthy();
    expect(publicarDesligado()).toBe(true);
    clicar('Nova pergunta em Seção sem nome');
    expect(document.activeElement).toBe(screen.getByLabelText('Pergunta'));
    expect(screen.getByText('Escreva a pergunta.')).toBeTruthy();
  });

  it('medida sem unidade não publica, mas o rascunho salva', async () => {
    const padroes = await abrirRascunho();
    escrever('Tipo de resposta', 'numero');
    const unidade = screen.getByLabelText('Unidade');
    const erro = screen.getByText('Escreva a unidade. Exemplo: cm.');
    expect(unidade.getAttribute('aria-describedby')).toBe(erro.id);
    expect(screen.getByText(`a unidade de "${LIMPO}"`)).toBeTruthy();
    expect(publicarDesligado()).toBe(true);
    clicar('Salvar rascunho');
    expect(await screen.findByText('Rascunho salvo.')).toBeTruthy();
    expect(JSON.stringify(padroes.documento('roteiro_visita')?.rascunho)).toContain('"unidade":""');
  });

  it.each([
    { forma: 'numero', alvo: '', motivo: 'Escreva o número do alvo ou escolha "Sem alvo".', travaSalvar: true },
    {
      forma: 'numero',
      alvo: '22,555',
      motivo: 'Escreva só o número, com até 2 casas. Exemplo: 22,5.',
      travaSalvar: true,
    },
    { forma: 'escala', alvo: '6', motivo: 'O alvo da escala vai de 0 a 5.', travaSalvar: false },
  ])('alvo de $forma com "$alvo" não publica nem vira pergunta sem alvo', async (caso) => {
    const { forma, alvo, motivo, travaSalvar } = caso;
    await abrirRascunho();
    escrever('Tipo de resposta', forma);
    if (forma === 'numero') escrever('Unidade', 'cm');
    escrever('Alvo', 'maximo');
    escrever('Valor do alvo', alvo);
    expect(screen.getByText(motivo)).toBeTruthy();
    expect(publicarDesligado()).toBe(true);
    expect(screen.getByRole('button', { name: 'Salvar rascunho' }).hasAttribute('disabled')).toBe(travaSalvar);
  });

  it('publicado só mostra: sem criar, tirar ou editar', async () => {
    abrir(criarPadroes());
    await screen.findByRole('button', { name: 'Criar rascunho v2' });
    expect(screen.getByLabelText('Pergunta').closest('fieldset')?.disabled).toBe(true);
    expect(screen.queryByRole('button', { name: 'Nova seção' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Tirar do roteiro/ })).toBeNull();
  });

  it('começa do zero quando não há roteiro', async () => {
    abrir(criarPadroes({}));
    clicar(await screen.findByRole('button', { name: 'Criar rascunho v1' }));
    expect(screen.getByText('O roteiro está vazio')).toBeTruthy();
    clicar('Nova seção');
    expect(screen.getAllByLabelText('Nome da seção')).toHaveLength(1);
  });
});

describe('SAA-267 · placar 7 · o rascunho não se perde', () => {
  it('recarregar a página traz o que não foi salvo, com o alvo pela metade; descartar volta e desfaz', async () => {
    const padroes = await abrirRascunho();
    escrever('Tipo de resposta', 'escala');
    escrever('Alvo', 'maximo');
    escrever('Valor do alvo', '2,');
    cleanup();
    abrir(padroes);
    expect(await screen.findByText(/Trouxemos de volta/)).toBeTruthy();
    expect(screen.getByLabelText('Valor do alvo')).toHaveProperty('value', '2,');
    clicar('Descartar');
    expect(screen.getByLabelText('Tipo de resposta')).toHaveProperty('value', 'sem_medida');
    clicar('Desfazer');
    expect(screen.getByLabelText('Valor do alvo')).toHaveProperty('value', '2,');
  });

  it('falha ao salvar mantém a tela e a cópia; salvar de verdade apaga a cópia', async () => {
    const padroes = criarPadroes();
    const salvar = vi.spyOn(padroes, 'salvarRascunhoDoPadrao');
    salvar.mockResolvedValueOnce(falha({ codigo: 'sem_conexao' }));
    await abrirRascunho(padroes);
    escrever('Pergunta', 'Cocho limpo hoje');
    clicar('Salvar rascunho');
    expect(await screen.findByText(/Sem sinal: nada foi gravado/)).toBeTruthy();
    expect(screen.getByLabelText('Pergunta')).toHaveProperty('value', 'Cocho limpo hoje');
    expect(localStorage).toHaveLength(1);
    clicar('Salvar rascunho');
    expect(await screen.findByText('Rascunho salvo.')).toBeTruthy();
    expect(localStorage).toHaveLength(0);
  });

  it('se o roteiro mudou no servidor, a pessoa escolhe qual fica', async () => {
    const padroes = await abrirRascunho();
    escrever('Pergunta', 'A minha pergunta');
    cleanup();
    const outro = publicado(padroes);
    await padroes.salvarRascunhoDoPadrao({ ...outro, secoes: outro.secoes.slice(1) });
    abrir(padroes);
    expect(await screen.findByText('O roteiro mudou depois das suas alterações')).toBeTruthy();
    expect(screen.queryByLabelText('Pergunta')).toBeNull();
    clicar('Usar as minhas alterações');
    await waitFor(() => {
      expect(screen.getByLabelText('Pergunta')).toHaveProperty('value', 'A minha pergunta');
    });
  });
});
