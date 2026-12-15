import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  criarPadroesDocumentaisEmMemoria,
  criarRelogioEmMemoria,
  padroesDocumentaisNaVersao1,
} from '@central/aplicacao/testes';
import { abrirComoPapel, AGORA_DE_TESTE, CENTRAL_COMPLETA, CONSULTOR_DE_TESTE } from '../../../app/cenarioDeTeste';

const TELAS_DE_TABELA = [
  ['/padroes/categorias', 'Categorias animais', 'Publicado v8'],
  ['/padroes/causas-e-racas', 'Causas de morte e raças', 'Publicado v4'],
  ['/padroes/insumos', 'Insumos e embalagens', 'Publicado v1'],
] as const;

const TELAS_SEM_EFEITO = [
  ['/padroes/fatores', 'Fatores e tolerâncias', 'tolerâncias: E4'],
  ['/padroes/recomendacoes', 'Recomendações padrão', 'a confirmar'],
] as const;

const TELAS_REAIS = [
  ['/padroes/metas', 'Indicadores de meta e semáforo'],
  ['/padroes/pops', 'Fabricação de proteinado (batida)'],
  ['/padroes/trilha', 'Conhecimento e trilha'],
] as const;

function abrir(caminho: string) {
  return abrirComoPapel('diretoria_tecnica', caminho, { flags: CENTRAL_COMPLETA });
}

describe('T-601, T-604 e T-612 · tabelas lidas e publicadas de verdade (D-929)', () => {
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

  it('T-612 · editar a causa de morte e publicar pede a próxima versão das causas', async () => {
    abrir('/padroes/causas-e-racas');
    fireEvent.change(await screen.findByLabelText('Causa de morte · aftosa'), { target: { value: 'Aftosa' } });
    fireEvent.click(screen.getByRole('button', { name: 'Publicar v5' }));
    expect(await screen.findByText('Publicada a versão 5.')).toBeTruthy();
  });

  it('T-612 · editar a raça e publicar pede a próxima versão das raças', async () => {
    abrir('/padroes/causas-e-racas');
    fireEvent.change(await screen.findByLabelText('Raça · angus'), { target: { value: 'Aberdeen Angus' } });
    fireEvent.click(screen.getByRole('button', { name: 'Publicar v7' }));
    expect(await screen.findByText('Publicada a versão 7.')).toBeTruthy();
  });

  it('T-604 · diz que o estoque cadastra insumo novo pelo catálogo publicado', async () => {
    abrir('/padroes/insumos');
    expect(await screen.findByText(/o estoque cadastra insumo novo por este catálogo/)).toBeTruthy();
    expect(screen.queryByText(/ainda não escolhem insumo/)).toBeNull();
  });

  it('T-604 · editar o insumo e publicar pede a próxima versão', async () => {
    abrir('/padroes/insumos');
    fireEvent.change(await screen.findByLabelText('Insumo · nucleo_mineral_120p'), {
      target: { value: 'Núcleo mineral 140 P' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Publicar v2' }));
    expect(await screen.findByText('Publicada a versão 2.')).toBeTruthy();
  });
});

describe('D-963 · padrão documental sem módulo leitor fica indisponível', () => {
  it('T-600 lista os padrões sem leitor como Indisponível, com o consumidor previsto', async () => {
    abrir('/padroes');
    expect(await screen.findByRole('heading', { level: 1, name: 'Padrões e versões' })).toBeTruthy();
    const tabela = within(await screen.findByRole('table'));
    for (const titulo of ['Fatores de condição e tolerâncias', 'Recomendações padrão']) {
      const linha = tabela.getByRole('rowheader', { name: titulo });
      expect(within(linha.closest('tr') ?? linha).getByText('Indisponível')).toBeTruthy();
    }
  });

  it('T-600 mostra o km padrão e os insumos com o leitor real e a versão em uso (D-978, D-963)', async () => {
    abrir('/padroes');
    expect(await screen.findByRole('heading', { level: 1, name: 'Padrões e versões' })).toBeTruthy();
    const tabela = within(await screen.findByRole('table'));
    const km = within(tabela.getByRole('rowheader', { name: 'Valor do km' }).closest('tr') ?? document.body);
    expect(km.queryByText('Indisponível')).toBeNull();
    expect(km.getByText('Consultor · Despesas e km da visita')).toBeTruthy();
    expect(km.getByText('sem versão')).toBeTruthy();
    const insumos = within(
      tabela.getByRole('rowheader', { name: 'Insumos e embalagens' }).closest('tr') ?? document.body,
    );
    expect(insumos.queryByText('Indisponível')).toBeNull();
    expect(insumos.getByText('Página do cliente · Estoque')).toBeTruthy();
    expect(insumos.getByText('v1')).toBeTruthy();
  });

  it('T-600 mostra os padrões da diretoria com o leitor real e a versão em uso (lote 4)', async () => {
    abrir('/padroes');
    const tabela = within(await screen.findByRole('table'));
    for (const [titulo, leitor] of [
      ['Modelos sanitários', 'Página do cliente · Calendário sanitário (E6)'],
      ['Alertas e prazos', 'Motor de alertas e prazos das entregas (D2)'],
      ['Nota de saúde e tempos padrão', 'Motor da nota de saúde (D3) · custo das horas (E13)'],
      ['Roteiro de visita', 'Campo · Roteiro da visita do consultor (E1)'],
    ] as const) {
      const linha = within(tabela.getByRole('rowheader', { name: titulo }).closest('tr') ?? document.body);
      expect(linha.queryByText('Indisponível')).toBeNull();
      expect(linha.getByText(leitor)).toBeTruthy();
    }
  });

  it.each(TELAS_SEM_EFEITO)('%s abre com o título "%s" e o consumidor "%s"', async (caminho, titulo, consumidor) => {
    abrir(caminho);
    expect(await screen.findByRole('heading', { level: 1, name: titulo })).toBeTruthy();
    expect(await screen.findByText('Indisponível')).toBeTruthy();
    expect(screen.getByText(new RegExp(consumidor))).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Publicar|Criar rascunho/ })).toBeNull();
  });
});

describe('T-603 e T-605 a T-613 · padrões documentais lidos e gravados de verdade (D-047)', () => {
  it.each(TELAS_REAIS)('%s mostra a v1 publicada de "%s" sem o selo de exemplo', async (caminho, titulo) => {
    abrir(caminho);
    expect(await screen.findByRole('heading', { level: 1, name: titulo })).toBeTruthy();
    expect(screen.getByText('Publicado v1')).toBeTruthy();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
  });

  it('T-606 · o núcleo lista os indicadores publicados', async () => {
    abrir('/padroes/metas');
    const nucleo = await screen.findByRole('list', { name: 'Indicadores do núcleo' });
    expect(within(nucleo).getByText('GMD')).toBeTruthy();
  });

  it('D-046 · quem não é da diretoria técnica lê, mas o servidor recusa gravar', async () => {
    const padroesDocumentais = criarPadroesDocumentaisEmMemoria({
      autor: { id: CONSULTOR_DE_TESTE.usuarioId, vinculos: [], equipeMaxima: ['consultor'] },
      relogio: criarRelogioEmMemoria(AGORA_DE_TESTE),
      iniciais: padroesDocumentaisNaVersao1(),
    });
    abrirComoPapel('diretoria_tecnica', '/padroes/metas', { flags: CENTRAL_COMPLETA, padroesDocumentais });
    fireEvent.click(await screen.findByRole('button', { name: 'Criar rascunho v2' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    expect(await screen.findByText(/Só a diretoria técnica edita e publica/)).toBeTruthy();
  });

  it('T-611 · remover quem vê tira o papel da lista', async () => {
    abrir('/padroes/pops');
    fireEvent.click(await screen.findByRole('button', { name: 'Remover Capataz' }));
    expect(screen.queryByRole('button', { name: 'Remover Capataz' })).toBeNull();
  });

  it('T-611 · E15 · D-961 · o editor grava as telas onde o POP aparece no "?"', async () => {
    const padroesDocumentais = criarPadroesDocumentaisEmMemoria({
      autor: { id: CONSULTOR_DE_TESTE.usuarioId, vinculos: [], equipeMaxima: ['diretoria_tecnica'] },
      relogio: criarRelogioEmMemoria(AGORA_DE_TESTE),
      iniciais: padroesDocumentaisNaVersao1(),
    });
    abrirComoPapel('diretoria_tecnica', '/padroes/pops', { flags: CENTRAL_COMPLETA, padroesDocumentais });
    fireEvent.click(await screen.findByRole('button', { name: 'Criar rascunho v2' }));
    fireEvent.change(screen.getByLabelText('Caminho da tela'), { target: { value: 'batida' } });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar tela' }));
    expect(screen.getByText(/O caminho começa com “\/”/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Caminho da tela'), { target: { value: '/campo/:fazendaId/batida' } });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar tela' }));
    fireEvent.change(screen.getByLabelText('Caminho da tela'), { target: { value: '/despesas' } });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar tela' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remover a tela /despesas' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    await waitFor(() => {
      const conteudo = padroesDocumentais.documento('pops')?.rascunho?.conteudo;
      expect(conteudo?.tipo === 'pops' ? conteudo.pops[0]?.telas : undefined).toEqual(['/campo/:fazendaId/batida']);
    });
  });

  it('T-613 · subir um artigo muda a ordem da trilha', async () => {
    abrir('/padroes/trilha');
    fireEvent.click(await screen.findByRole('button', { name: 'Subir Montar o PAN da seca' }));
    const linhas = screen.getAllByRole('row').map((linha) => linha.textContent);
    expect(linhas[1]).toContain('Montar o PAN da seca');
  });
});
