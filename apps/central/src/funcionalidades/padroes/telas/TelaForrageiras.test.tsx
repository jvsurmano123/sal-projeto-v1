import { configure, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel, criarPadroesEmMemoria } from '../../../app/cenarioDeTeste';

const CAMINHO = '/padroes/forrageiras';

configure({ asyncUtilTimeout: 5_000 });

function mudarCelula(rotulo: string, valor: string) {
  const celula = screen.getByRole('textbox', { name: rotulo });
  fireEvent.focus(celula);
  fireEvent.change(celula, { target: { value: valor } });
  fireEvent.blur(celula);
}

async function abrirOEditor() {
  const aberto = abrirComoPapel('diretoria_tecnica', CAMINHO);
  fireEvent.click(await screen.findByRole('button', { name: 'Criar rascunho v5' }));
  await screen.findByRole('table', { name: 'Forrageiras do rascunho' });
  return aberto;
}

function linhaDa(nome: string) {
  const tabela = screen.getByRole('table', { name: 'Forrageiras do rascunho' });
  const linha = within(tabela)
    .getAllByRole('row')
    .find((candidata) => within(candidata).queryByRole('rowheader')?.textContent.startsWith(nome) === true);
  if (linha === undefined) throw new Error(`linha ${nome} não encontrada`);
  return linha;
}

describe('D-913 · D-911 · T-602 tabela por forrageira com o suporte calculado', () => {
  it('lista as 7 forrageiras da v4 com produção, diferimento, alturas e suporte águas · seca', async () => {
    abrirComoPapel('diretoria_tecnica', CAMINHO);

    const tabela = await screen.findByRole('table', { name: 'Forrageiras publicadas' });
    const linhas = within(tabela).getAllByRole('row').slice(1);
    expect(linhas).toHaveLength(7);
    const braquiarao = linhas[0]?.textContent ?? '';
    expect(braquiarao).toContain('Braquiarão (Marandu)');
    expect(braquiarao).toContain('Bra');
    expect(braquiarao).toContain('11.000');
    expect(braquiarao).toContain('6.500');
    expect(braquiarao).toContain('600 · 605');
    expect(linhas[6]?.textContent).toContain('—');
    expect(screen.getByText('Publicado v4')).toBeTruthy();
    expect(screen.getByText(/\(11\.000 − 6\.500\) ÷ 150 ÷ 5,0% =/)).toBeTruthy();
  });

  it('o consultor não abre os padrões', async () => {
    abrirComoPapel('consultor', CAMINHO);

    expect(await screen.findByRole('heading', { name: 'Os Padrões Máxima são da diretoria técnica' })).toBeTruthy();
  });

  it('sem sinal ao abrir as forrageiras', async () => {
    const padroes = criarPadroesEmMemoria();
    padroes.forrageiras.falharAoLer({ codigo: 'sem_conexao' });
    abrirComoPapel('diretoria_tecnica', CAMINHO, { padroes });

    expect(await screen.findByText('Sem sinal')).toBeTruthy();
  });
});

describe('D-046 · D-047 · T-602 editor versionado das forrageiras da diretoria técnica', () => {
  it('"Criar rascunho v5" abre a mesma tabela editável baseada na v4', async () => {
    await abrirOEditor();

    const barra = screen.getByRole('region', { name: 'Documento Forrageiras' });
    expect(barra.textContent).toContain('Rascunho · sem alterações');
    expect(barra.textContent).toContain('baseado na v4 · publicada 15/07/2026');
    expect(screen.getByRole('textbox', { name: 'Braquiarão (Marandu) · produção potencial' })).toHaveProperty(
      'value',
      '11.000',
    );
    expect(screen.getByRole('button', { name: 'Publicar v5' })).toHaveProperty('disabled', false);
  });

  it('D-911 · estado alterado: "•" na célula, conta a alteração e o suporte águas · seca é recalculado', async () => {
    await abrirOEditor();

    mudarCelula('Mombaça · diferimento', '6500');

    const diferimento = screen.getByRole('textbox', { name: 'Mombaça · diferimento' });
    expect(diferimento.dataset['estado']).toBe('alterada');
    expect(diferimento).toHaveProperty('value', '• 6.500');
    expect(linhaDa('Mombaça').textContent).toContain('1.000 · 605');
    expect(screen.getByRole('region', { name: 'Documento Forrageiras' }).textContent).toContain(
      'Rascunho · 1 alteração',
    );
  });

  it('estado editando: a linha em edição avisa que o suporte recalcula ao sair da célula', async () => {
    await abrirOEditor();

    fireEvent.focus(screen.getByRole('textbox', { name: 'Jaraguá · produção potencial' }));

    expect(linhaDa('Jaraguá').textContent).toContain('recalcula ao sair da célula');
  });

  it('D-913 · estado inválido: diferimento acima da produção desliga o Publicar v5 e diz a célula', async () => {
    await abrirOEditor();

    mudarCelula('Angola · diferimento', '9500');

    expect(screen.getByRole('textbox', { name: 'Angola · diferimento' }).dataset['estado']).toBe('invalida');
    expect(linhaDa('Angola').textContent).toContain('Acima da produção (máx. 9.000)');
    expect(screen.getByRole('button', { name: 'Publicar v5' })).toHaveProperty('disabled', true);
    expect(
      screen.getByText('"Publicar v5" fica desligado até corrigir 1 célula inválida (Angola · diferimento).'),
    ).toBeTruthy();
  });

  it('D-913 · alturas novas numa forrageira sem altura ficam alteradas; saída maior que a entrada é inválida', async () => {
    await abrirOEditor();

    mudarCelula('Angola · altura de entrada', '30');
    mudarCelula('Angola · altura de saída', '60');

    expect(screen.getByRole('textbox', { name: 'Angola · altura de entrada' }).dataset['estado']).toBe('invalida');
    expect(linhaDa('Angola').textContent).toContain('Saída menor que a entrada');

    mudarCelula('Angola · altura de entrada', '60');
    mudarCelula('Angola · altura de saída', '30');

    expect(screen.getByRole('textbox', { name: 'Angola · altura de saída' }).dataset['estado']).toBe('alterada');
    expect(screen.getByRole('button', { name: 'Publicar v5' })).toHaveProperty('disabled', false);
  });

  it('T-602 · "+ Nova forrageira" sem dados desliga o Publicar v5 até preencher a linha', async () => {
    await abrirOEditor();

    fireEvent.click(screen.getByRole('button', { name: '+ Nova forrageira' }));

    expect(screen.getByRole('textbox', { name: 'Nova forrageira 8 · nome' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Publicar v5' })).toHaveProperty('disabled', true);
    expect(screen.getByText(/corrigir 1 célula inválida \(Nova forrageira 8 · nome\)/)).toBeTruthy();
  });

  it('T-602 · nome repetido na forrageira nova é inválido', async () => {
    await abrirOEditor();
    fireEvent.click(screen.getByRole('button', { name: '+ Nova forrageira' }));

    fireEvent.change(screen.getByRole('textbox', { name: 'Nova forrageira 8 · nome' }), {
      target: { value: 'mombaca' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: 'Nova forrageira 8 · sigla' }), { target: { value: 'M2' } });

    const linha = screen.getByRole('textbox', { name: 'Nova forrageira 8 · nome' }).closest('[role="row"]');
    expect(linha?.textContent).toContain('Já existe uma forrageira com esse nome');
    expect(screen.getByText(/corrigir 1 célula inválida \(mombaca · nome\)/)).toBeTruthy();
  });

  it('D-047 · salvar guarda o rascunho sem publicar: ao voltar, a tela abre no editor', async () => {
    const { padroes } = await abrirOEditor();
    mudarCelula('Mombaça · diferimento', '6500');

    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));

    expect(await screen.findByText(/Rascunho salvo/)).toBeTruthy();
    const documento = padroes.forrageiras.documento();
    expect(documento?.versoes.map(({ numero }) => numero)).toEqual([4]);
    expect(documento?.rascunho?.baseadoNa).toBe(4);
  });

  it('D-047 · publica a v5 com a forrageira nova: a v4 fica igual e a tela volta à leitura da v5', async () => {
    const { padroes } = await abrirOEditor();
    const v4 = padroes.forrageiras.documento()?.versoes[0];
    fireEvent.click(screen.getByRole('button', { name: '+ Nova forrageira' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Nova forrageira 8 · nome' }), {
      target: { value: 'Tifton 85' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: 'Nova forrageira 8 · sigla' }), { target: { value: 'Tif' } });
    mudarCelula('Tifton 85 · produção potencial', '15000');
    mudarCelula('Tifton 85 · diferimento', '5000');
    mudarCelula('Tifton 85 · densidade', '100');
    mudarCelula('Tifton 85 · dias de safra', '160');

    fireEvent.click(screen.getByRole('button', { name: 'Publicar v5' }));

    expect(await screen.findByText(/Nova versão publicada/)).toBeTruthy();
    await waitFor(() => {
      expect(screen.getByText('Publicado v5')).toBeTruthy();
    });
    const documento = padroes.forrageiras.documento();
    expect(documento?.versoes.map(({ numero }) => numero)).toEqual([4, 5]);
    expect(documento?.versoes[0]).toEqual(v4);
    expect(documento?.versoes[1]?.conteudo.forrageiras.at(-1)).toMatchObject({ codigo: 'tifton_85', sigla: 'Tif' });
    const tabela = screen.getByRole('table', { name: 'Forrageiras publicadas' });
    expect(within(tabela).getAllByRole('row').slice(1)).toHaveLength(8);
  });
});
