import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  criarPadroesDocumentaisEmMemoria,
  criarRelogioEmMemoria,
  padroesDocumentaisNaVersao1,
} from '@central/aplicacao/testes';
import { abrirComoPapel, AGORA_DE_TESTE, CENTRAL_COMPLETA, CONSULTOR_DE_TESTE } from '../../../app/cenarioDeTeste';

const TELAS_DE_EXEMPLO = [['/padroes/insumos', 'Insumos e embalagens']] as const;

const TELAS_DE_TABELA = [
  ['/padroes/categorias', 'Categorias animais', 'Publicado v8'],
  ['/padroes/causas-e-racas', 'Causas de morte e raças', 'Publicado v4'],
] as const;

const TELAS_REAIS = [
  ['/padroes/fatores', 'Fatores e tolerâncias'],
  ['/padroes/modelos-sanitarios', 'Modelos sanitários'],
  ['/padroes/metas', 'Indicadores de meta e semáforo'],
  ['/padroes/alertas', 'Alertas e prazos'],
  ['/padroes/saude', 'Nota de saúde e tempos padrão'],
  ['/padroes/roteiro-de-visita', 'Roteiro de visita'],
  ['/padroes/recomendacoes', 'Recomendações padrão'],
  ['/padroes/pops', 'Fabricação de proteinado (batida)'],
  ['/padroes/trilha', 'Conhecimento e trilha'],
] as const;

function abrir(caminho: string) {
  return abrirComoPapel('diretoria_tecnica', caminho, { flags: CENTRAL_COMPLETA });
}

async function criarRascunho(caminho: string) {
  abrir(caminho);
  fireEvent.click(await screen.findByRole('button', { name: 'Criar rascunho v2' }));
}

describe('T-604 · insumos ainda não têm edição real', () => {
  it.each(TELAS_DE_EXEMPLO)('%s abre com o título "%s" e o estado de indisponível', async (caminho, titulo) => {
    abrir(caminho);
    expect(await screen.findByRole('heading', { level: 1, name: titulo })).toBeTruthy();
    expect(await screen.findByText('Indisponível')).toBeTruthy();
    expect(screen.getByText(/ainda não está ligada ao banco/)).toBeTruthy();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
  });
});

describe('T-601 e T-612 · categorias, raças e causas lidas e publicadas de verdade (D-929)', () => {
  it.each(TELAS_DE_TABELA)('%s mostra a versão vigente de "%s"', async (caminho, titulo, versao) => {
    abrir(caminho);
    expect(await screen.findByRole('heading', { level: 1, name: titulo })).toBeTruthy();
    expect(await screen.findByText(versao)).toBeTruthy();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
  });

  it('T-601 · editar a categoria e publicar pede a próxima versão', async () => {
    abrir('/padroes/categorias');
    fireEvent.change(await screen.findByLabelText('Categoria · vaca'), { target: { value: 'Vaca de cria' } });
    fireEvent.click(screen.getByRole('button', { name: 'Publicar v9' }));
    expect(await screen.findByText('Publicada a versão 9.')).toBeTruthy();
  });

  it('T-612 · as raças têm a própria versão vigente', async () => {
    abrir('/padroes/causas-e-racas');
    expect(await screen.findByText('Publicado v6')).toBeTruthy();
  });
});

describe('T-603 e T-605 a T-613 · padrões documentais lidos e gravados de verdade (D-047)', () => {
  it.each(TELAS_REAIS)('%s mostra a v1 publicada de "%s" sem o selo de exemplo', async (caminho, titulo) => {
    abrir(caminho);
    expect(await screen.findByRole('heading', { level: 1, name: titulo })).toBeTruthy();
    expect(screen.getByText('Publicado v1')).toBeTruthy();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
  });

  it('T-603 · máximo menor que o mínimo é inválido e impede a publicação', async () => {
    await criarRascunho('/padroes/fatores');
    fireEvent.change(screen.getByLabelText('Máximo de Proteinado 0,1 % PV'), { target: { value: '200' } });
    expect(screen.getByText('Máx. menor que o mín.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Publicar v2' }).hasAttribute('disabled')).toBe(true);
  });

  it('T-607 · editar o rascunho e publicar grava a v2', async () => {
    await criarRascunho('/padroes/alertas');
    fireEvent.change(screen.getByLabelText('Limite · Consumo abaixo do PAN'), {
      target: { value: '−25 % por 7 dias' },
    });
    expect(screen.getByText(/1 alteração/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Publicar v2' }));
    expect(await screen.findByText('Versão publicada.')).toBeTruthy();
    expect(await screen.findByText('Publicado v2')).toBeTruthy();
    expect(screen.getByText('−25 % por 7 dias')).toBeTruthy();
  });

  it('T-610 · salvar o rascunho guarda e mantém a v1 em uso', async () => {
    await criarRascunho('/padroes/recomendacoes');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    expect(await screen.findByText('Rascunho salvo.')).toBeTruthy();
    expect(screen.getByText('Rascunho v2')).toBeTruthy();
  });

  it('D-046 · quem não é da diretoria técnica lê o padrão, mas o servidor recusa gravar', async () => {
    const padroesDocumentais = criarPadroesDocumentaisEmMemoria({
      autor: { id: CONSULTOR_DE_TESTE.usuarioId, vinculos: [], equipeMaxima: ['consultor'] },
      relogio: criarRelogioEmMemoria(AGORA_DE_TESTE),
      iniciais: padroesDocumentaisNaVersao1(),
    });
    abrirComoPapel('diretoria_tecnica', '/padroes/alertas', { flags: CENTRAL_COMPLETA, padroesDocumentais });
    fireEvent.click(await screen.findByRole('button', { name: 'Criar rascunho v2' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    expect(await screen.findByText(/Só a diretoria técnica edita e publica/)).toBeTruthy();
  });

  it('T-606 · o núcleo lista os indicadores publicados', async () => {
    abrir('/padroes/metas');
    const nucleo = await screen.findByRole('list', { name: 'Indicadores do núcleo' });
    expect(within(nucleo).getByText('GMD')).toBeTruthy();
  });

  it('T-608 · pesos que não somam 100% bloqueiam a publicação e a prévia fica sem base', async () => {
    await criarRascunho('/padroes/saude');
    fireEvent.change(screen.getByLabelText('Peso de Rotina (lançamentos em dia, ações concluídas) em %'), {
      target: { value: '20' },
    });
    expect(screen.getByText(/Soma 105%/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Publicar v2' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getAllByText('sem base')).toHaveLength(3);
  });

  it('T-609 · editar a pergunta de um item conta como alteração no rascunho', async () => {
    await criarRascunho('/padroes/roteiro-de-visita');
    expect(screen.getByText(/sem alterações/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Pergunta'), { target: { value: 'Cocho limpo, sem sobra' } });
    expect(screen.getByText(/1 alteração/)).toBeTruthy();
  });

  it('T-611 · remover quem vê tira o papel da lista', async () => {
    abrir('/padroes/pops');
    fireEvent.click(await screen.findByRole('button', { name: 'Remover Capataz' }));
    expect(screen.queryByRole('button', { name: 'Remover Capataz' })).toBeNull();
  });

  it('T-613 · subir um artigo muda a ordem da trilha', async () => {
    abrir('/padroes/trilha');
    fireEvent.click(await screen.findByRole('button', { name: 'Subir Montar o PAN da seca' }));
    const linhas = screen.getAllByRole('row').map((linha) => linha.textContent);
    expect(linhas[1]).toContain('Montar o PAN da seca');
  });
});
