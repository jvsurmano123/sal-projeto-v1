import { criarRepositorioDoPadraoDeManejoEmMemoria } from '@central/aplicacao/testes';
import { configure, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel as abrirComo, criarPadroesEmMemoria } from '../../../app/cenarioDeTeste';

const CAMINHO = '/padroes/parametros-de-manejo';

function mudarCelula(rotulo: string, valor: string) {
  const celula = screen.getByRole('textbox', { name: rotulo });
  fireEvent.focus(celula);
  fireEvent.change(celula, { target: { value: valor } });
  fireEvent.blur(celula);
}

configure({ asyncUtilTimeout: 5_000 });

describe('D-916 · D-912 · D-918 · D-915 · editor dos parâmetros de manejo da diretoria técnica', () => {
  it('mostra OF, consumo, mês de início das águas, faixas, tamanho de lote e curvas do rascunho v3', async () => {
    abrirComo('diretoria_tecnica', CAMINHO);

    expect(await screen.findByRole('heading', { level: 1, name: 'Parâmetros de manejo de pastagem' })).toBeTruthy();
    expect(await screen.findByRole('textbox', { name: 'OF nas águas' })).toHaveProperty('value', '5,0');
    expect(screen.getByRole('textbox', { name: 'Consumo' })).toHaveProperty('value', '2,5');
    expect(screen.getByRole('combobox', { name: 'Mês de início das águas' })).toHaveProperty('value', '10');
    expect(screen.getByText('Águas · out → mar')).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Na meta até' })).toHaveProperty('value', '100');
    expect(screen.getByRole('textbox', { name: 'Atenção até' })).toHaveProperty('value', '110');
    expect(screen.getByRole('textbox', { name: 'Bezerros · máximo de cabeças' })).toHaveProperty('value', '240');
    expect(screen.getByRole('textbox', { name: 'Boi · jan (% do ganho do ano)' })).toHaveProperty('value', '16');
    expect(screen.getAllByText('✓ 100%')).toHaveLength(4);
  });

  it('D-047 · estado alterado: valor diferente da versão base com "•" e o valor anterior', async () => {
    abrirComo('diretoria_tecnica', CAMINHO);

    const ofNaSeca = await screen.findByRole('textbox', { name: 'OF na seca' });
    expect(ofNaSeca).toHaveProperty('value', '• 5,5');
    expect(screen.getByText('era 5,0 na v2')).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Garrotes · máximo de cabeças' }).dataset['estado']).toBe('alterada');
    expect(screen.getByRole('region', { name: 'Documento Parâmetros de manejo' }).textContent).toContain(
      'Rascunho · 3 alterações',
    );
  });

  it('D-915 · estado inválido: curva que não soma 100% bloqueia o Publicar v3', async () => {
    abrirComo('diretoria_tecnica', CAMINHO);

    expect(await screen.findByText('✕ 99% · falta 1')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Publicar v3' })).toHaveProperty('disabled', true);
    expect(
      screen.getByText(/"Publicar v3" fica desligado até corrigir 1 item inválido \(Repasse soma 99%/),
    ).toBeTruthy();
  });

  it('D-047 · corrigida a curva, publica a v3 e o painel passa a mostrar a v3 em uso', async () => {
    const { padroes } = abrirComo('diretoria_tecnica', CAMINHO);
    await screen.findByText('✕ 99% · falta 1');

    mudarCelula('Repasse · jan (% do ganho do ano)', '16');
    fireEvent.click(screen.getByRole('button', { name: 'Publicar v3' }));

    expect(await screen.findByText(/Nova versão publicada/)).toBeTruthy();
    expect(padroes.padroes.documento()?.versoes.map(({ numero }) => numero)).toEqual([1, 2, 3]);
    await waitFor(() => {
      expect(within(screen.getByRole('region', { name: 'Versões' })).getByText('v3 · em uso')).toBeTruthy();
    });
  });

  it('valor inválido no campo mostra o erro abaixo e conta como item inválido', async () => {
    abrirComo('diretoria_tecnica', CAMINHO);
    const consumo = await screen.findByRole('textbox', { name: 'Consumo' });

    fireEvent.focus(consumo);
    fireEvent.change(consumo, { target: { value: '0' } });
    fireEvent.blur(consumo);

    expect(screen.getByText('Informe um valor maior que zero.')).toBeTruthy();
    expect(screen.getByText(/corrigir 2 itens inválidos/)).toBeTruthy();
  });

  it('salvar rascunho grava o que foi editado sem publicar', async () => {
    const { padroes } = abrirComo('diretoria_tecnica', CAMINHO);
    await screen.findByText('✕ 99% · falta 1');

    mudarCelula('Engorda · máximo de cabeças', '90');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));

    expect(await screen.findByText(/Rascunho salvo/)).toBeTruthy();
    expect(padroes.padroes.documento()?.rascunho?.conteudo.tamanhoMaximoDeLote.engorda).toBe(90);
    expect(padroes.padroes.documento()?.versoes).toHaveLength(2);
  });
});

describe('estados do editor de padrão (página 09 · Estados)', () => {
  it('D-058 · o consultor não vê o editor de padrões nem o item no menu', async () => {
    abrirComo('consultor', CAMINHO);

    expect(await screen.findByRole('heading', { name: 'Os Padrões Máxima são da diretoria técnica' })).toBeTruthy();
    expect(screen.queryByRole('textbox', { name: 'OF nas águas' })).toBeNull();
    const menu = screen.getByRole('navigation', { name: 'Navegação principal' });
    expect(within(menu).queryByRole('link', { name: 'Parâmetros de manejo' })).toBeNull();
  });

  it('sem sinal ao abrir: explica e oferece tentar de novo', async () => {
    const padroes = criarPadroesEmMemoria();
    padroes.padroes.falharAoLer({ codigo: 'sem_conexao' });
    abrirComo('diretoria_tecnica', CAMINHO, { padroes });

    expect(await screen.findByText('Sem sinal')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
  });

  it('erro do servidor ao abrir: diz o que aconteceu e oferece saída', async () => {
    const padroes = criarPadroesEmMemoria();
    padroes.padroes.falharAoLer({ codigo: 'falha_no_servidor' });
    abrirComo('diretoria_tecnica', CAMINHO, { padroes });

    expect(await screen.findByText('O servidor não respondeu')).toBeTruthy();
  });

  it('carregando: mostra o esqueleto com a mensagem para o leitor de tela', async () => {
    abrirComo('diretoria_tecnica', CAMINHO);

    expect(await screen.findByText('Abrindo os parâmetros de manejo…')).toBeTruthy();
  });

  it('vazio: sem padrão importado, explica de onde vem a primeira versão', async () => {
    const padroes = { ...criarPadroesEmMemoria(), padroes: criarRepositorioDoPadraoDeManejoEmMemoria() };
    abrirComo('diretoria_tecnica', CAMINHO, { padroes });

    expect(await screen.findByRole('heading', { name: 'O padrão de manejo ainda não foi importado' })).toBeTruthy();
  });

  it('sem sinal ao salvar: fica só leitura, com Salvar e Publicar desligados', async () => {
    const { padroes } = abrirComo('diretoria_tecnica', CAMINHO);
    await screen.findByText('✕ 99% · falta 1');
    padroes.padroes.falharAoLer({ codigo: 'sem_conexao' });

    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));

    expect(await screen.findByText('Sem sinal · só leitura')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Salvar rascunho' })).toHaveProperty('disabled', true);
    expect(screen.getByRole('textbox', { name: 'OF nas águas' })).toHaveProperty('disabled', true);
  });
});
