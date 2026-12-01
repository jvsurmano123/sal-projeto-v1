import { cleanup, render, screen } from '@testing-library/react';
import { userEvent } from 'vitest/browser';
import { afterEach, describe, expect, it } from 'vitest';

import { CampoDeTexto, noPaper, NumeroComUnidade, TEXTO_VALOR_ESTIMADO } from './Campo';
import historias from './Campo.stories';

const corDoToken = (token: string) => {
  const amostra = document.createElement('span');
  amostra.style.color = `var(${token})`;
  document.body.append(amostra);
  const cor = getComputedStyle(amostra).color;
  amostra.remove();
  return cor;
};

const caixaDoNumero = (campo: HTMLElement) => {
  const caixa = campo.parentElement?.parentElement;
  if (!caixa) throw new Error('caixa do número não encontrada');
  return caixa;
};

const bordaDe = (elemento: HTMLElement) => {
  const estilo = getComputedStyle(elemento);
  return { largura: estilo.borderTopWidth, estilo: estilo.borderTopStyle, cor: estilo.borderTopColor };
};

afterEach(() => {
  cleanup();
});

describe('DESIGN.md 4.1 · 12 · rótulo sempre visível acima do campo', () => {
  it('o campo de texto tem 40 px e o rótulo visível acima dá o nome do campo', () => {
    render(<CampoDeTexto rotulo="Nome do lote" placeholder="Ex.: L-22 Garrotes da seca" />);
    const campo = screen.getByRole('textbox', { name: 'Nome do lote' });
    const rotulo = screen.getByText('Nome do lote');

    expect(campo.getBoundingClientRect().height).toBe(40);
    expect(rotulo.getBoundingClientRect().bottom).toBeLessThanOrEqual(campo.getBoundingClientRect().top);
    expect(getComputedStyle(rotulo).visibility).toBe('visible');
    expect(getComputedStyle(rotulo).fontSize).toBe('13px');
    expect(getComputedStyle(rotulo).fontWeight).toBe('500');
    expect(getComputedStyle(campo).borderRadius).toBe('0px');
  });

  it('o número com unidade tem 40 px e o rótulo visível acima dá o nome do campo', () => {
    render(<NumeroComUnidade rotulo="Consumo alvo" unidade="g/cab/dia" defaultValue="200" />);
    const campo = screen.getByRole('textbox', { name: 'Consumo alvo' });
    const caixa = caixaDoNumero(campo);

    expect(caixa.getBoundingClientRect().height).toBe(40);
    expect(screen.getByText('Consumo alvo').getBoundingClientRect().bottom).toBeLessThanOrEqual(
      caixa.getBoundingClientRect().top,
    );
  });

  it('D-745 · a borda do campo usa --input (3:1, WCAG 1.4.11), não a borda decorativa', () => {
    render(<CampoDeTexto rotulo="Nome do lote" />);

    expect(bordaDe(screen.getByRole('textbox'))).toEqual({
      largura: '1px',
      estilo: 'solid',
      cor: corDoToken('--input'),
    });
  });
});

describe('DESIGN.md 4.1 · 12 · foco com borda foreground e anel ring', () => {
  it('campo de texto focado pelo teclado tem borda foreground e anel de 2 px ring com folga de 2 px', async () => {
    render(<CampoDeTexto rotulo="Nome do lote" />);
    await userEvent.tab();
    const campo = screen.getByRole('textbox', { name: 'Nome do lote' });
    const estilo = getComputedStyle(campo);

    expect(campo).toHaveFocus();
    await expect.poll(() => getComputedStyle(campo).borderTopColor).toBe(corDoToken('--foreground'));
    expect(estilo.outlineStyle).toBe('solid');
    expect(estilo.outlineWidth).toBe('2px');
    expect(estilo.outlineOffset).toBe('2px');
    expect(estilo.outlineColor).toBe(corDoToken('--ring'));
  });

  it('número com unidade focado tem a caixa inteira com borda foreground e anel ring', async () => {
    render(<NumeroComUnidade rotulo="Consumo alvo" unidade="g/cab/dia" defaultValue="200" />);
    await userEvent.tab();
    const campo = screen.getByRole('textbox', { name: 'Consumo alvo' });
    const caixa = getComputedStyle(caixaDoNumero(campo));

    expect(campo).toHaveFocus();
    expect(getComputedStyle(campo).outlineStyle).toBe('none');
    await expect.poll(() => getComputedStyle(caixaDoNumero(campo)).borderTopColor).toBe(corDoToken('--foreground'));
    expect(caixa.outlineStyle).toBe('solid');
    expect(caixa.outlineWidth).toBe('2px');
    expect(caixa.outlineOffset).toBe('2px');
    expect(caixa.outlineColor).toBe(corDoToken('--ring'));
  });
});

describe('DESIGN.md 12 · erro com borda de 2 px destructive e mensagem ligada por aria-describedby', () => {
  it('campo de texto com erro tem borda de 2 px destructive e a mensagem descreve o campo', () => {
    render(<CampoDeTexto rotulo="Nome do lote" defaultValue="L-14" erro="Já existe um lote L-14 nesta fazenda." />);
    const campo = screen.getByRole('textbox', { name: 'Nome do lote' });
    const mensagem = screen.getByText('Já existe um lote L-14 nesta fazenda.');

    expect(bordaDe(campo)).toEqual({ largura: '2px', estilo: 'solid', cor: corDoToken('--destructive') });
    expect(campo).toHaveAttribute('aria-invalid', 'true');
    expect(campo.getAttribute('aria-describedby')).toBe(mensagem.id);
    expect(campo).toHaveAccessibleDescription('Já existe um lote L-14 nesta fazenda.');
    expect(getComputedStyle(mensagem).color).toBe(corDoToken('--destructive'));
    expect(mensagem.getBoundingClientRect().top).toBeGreaterThanOrEqual(campo.getBoundingClientRect().bottom);
  });

  it('com erro e foco, a borda continua destructive', async () => {
    render(<CampoDeTexto rotulo="Nome do lote" erro="Já existe um lote L-14 nesta fazenda." />);
    await userEvent.tab();
    await new Promise((resolver) => setTimeout(resolver, 150));

    expect(bordaDe(screen.getByRole('textbox')).cor).toBe(corDoToken('--destructive'));
  });

  it('número com erro tem borda de 2 px destructive e a mensagem vem depois da unidade na descrição', () => {
    render(
      <NumeroComUnidade
        rotulo="Consumo alvo"
        unidade="g/cab/dia"
        defaultValue="2.000"
        erro="Acima da tolerância (máx. 600 g/cab/dia)."
      />,
    );
    const campo = screen.getByRole('textbox', { name: 'Consumo alvo' });

    expect(bordaDe(caixaDoNumero(campo))).toEqual({
      largura: '2px',
      estilo: 'solid',
      cor: corDoToken('--destructive'),
    });
    expect(campo).toHaveAttribute('aria-invalid', 'true');
    expect(campo).toHaveAccessibleDescription('g/cab/dia Acima da tolerância (máx. 600 g/cab/dia).');
  });

  it('sem erro, não há aria-invalid nem mensagem', () => {
    render(<CampoDeTexto rotulo="Nome do lote" />);
    const campo = screen.getByRole('textbox');

    expect(campo).not.toHaveAttribute('aria-invalid');
    expect(campo).not.toHaveAttribute('aria-describedby');
  });

  it('a descrição de quem usa o campo é mantida junto com a do erro', () => {
    render(
      <>
        <span id="dica">Como aparece no cocho.</span>
        <CampoDeTexto rotulo="Nome do lote" aria-describedby="dica" erro="Informe o nome do lote." />
      </>,
    );

    expect(screen.getByRole('textbox')).toHaveAccessibleDescription('Como aparece no cocho. Informe o nome do lote.');
  });
});

describe('DESIGN.md 4.1 · número com unidade alinhado à direita, tabular e com sufixo fixo', () => {
  it('o valor fica à direita, com algarismos tabulares, e a unidade é um sufixo em secondary e muted-foreground', () => {
    render(<NumeroComUnidade rotulo="Consumo alvo" unidade="g/cab/dia" defaultValue="200" />);
    const campo = screen.getByRole('textbox', { name: 'Consumo alvo' });
    const unidade = screen.getByText('g/cab/dia');
    const estiloDoCampo = getComputedStyle(campo);

    expect(estiloDoCampo.textAlign).toBe('right');
    expect(estiloDoCampo.fontVariantNumeric).toBe('tabular-nums');
    expect(campo).toHaveAttribute('inputmode', 'decimal');
    expect(campo).toHaveAccessibleDescription('g/cab/dia');
    expect(getComputedStyle(unidade).backgroundColor).toBe(corDoToken('--secondary'));
    expect(getComputedStyle(unidade).color).toBe(corDoToken('--muted-foreground'));
    expect(getComputedStyle(unidade).fontSize).toBe('13px');
    expect(unidade.getBoundingClientRect().left).toBeGreaterThanOrEqual(campo.getBoundingClientRect().right);
  });

  it('a unidade não muda de largura com o valor digitado', async () => {
    render(<NumeroComUnidade rotulo="Consumo alvo" unidade="g/cab/dia" defaultValue="2" />);
    const larguraAntes = screen.getByText('g/cab/dia').getBoundingClientRect().width;
    await userEvent.type(screen.getByRole('textbox'), '000000000000000');

    expect(screen.getByText('g/cab/dia').getBoundingClientRect().width).toBe(larguraAntes);
  });
});

describe('D-043 · D-140 · valor estimado com borda tracejada e "≈" na frente', () => {
  it('estimado tem borda tracejada muted-foreground, fundo secondary e "≈" antes do número', () => {
    render(<NumeroComUnidade rotulo="UA da categoria" unidade="UA" defaultValue="0,75" estimado />);
    const campo = screen.getByRole('textbox', { name: 'UA da categoria' });
    const caixa = caixaDoNumero(campo);
    const aproximado = screen.getByText('≈');

    expect(bordaDe(caixa)).toEqual({ largura: '1px', estilo: 'dashed', cor: corDoToken('--muted-foreground') });
    expect(getComputedStyle(caixa).backgroundColor).toBe(corDoToken('--secondary'));
    expect(aproximado.getBoundingClientRect().right).toBeLessThanOrEqual(campo.getBoundingClientRect().left);
    expect(campo.getBoundingClientRect().left - aproximado.getBoundingClientRect().right).toBeLessThanOrEqual(4);
    expect(aproximado).toHaveAttribute('aria-hidden', 'true');
    expect(campo).toHaveAccessibleDescription(`UA ${TEXTO_VALOR_ESTIMADO}`);
    expect(campo).toHaveValue('0,75');
  });

  it('estimado não fica esmaecido como o desabilitado', () => {
    render(<NumeroComUnidade rotulo="UA da categoria" unidade="UA" defaultValue="0,75" estimado />);
    const grupo = caixaDoNumero(screen.getByRole('textbox')).parentElement;
    if (!grupo) throw new Error('grupo não encontrado');

    expect(getComputedStyle(grupo).opacity).toBe('1');
  });

  it('sem estimado, não há "≈" nem borda tracejada', () => {
    render(<NumeroComUnidade rotulo="Consumo alvo" unidade="g/cab/dia" defaultValue="200" />);

    expect(screen.queryByText('≈')).toBeNull();
    expect(bordaDe(caixaDoNumero(screen.getByRole('textbox'))).estilo).toBe('solid');
  });
});

describe('DESIGN.md 12 · desabilitado com fundo secondary, borda decorativa e opacidade de 55%', () => {
  it('campo de texto desabilitado', () => {
    render(<CampoDeTexto rotulo="Nome do lote" defaultValue="L-07 Vacas paridas" disabled />);
    const campo = screen.getByRole('textbox', { name: 'Nome do lote' });
    const grupo = campo.parentElement;
    if (!grupo) throw new Error('grupo não encontrado');

    expect(campo).toBeDisabled();
    expect(getComputedStyle(campo).backgroundColor).toBe(corDoToken('--secondary'));
    expect(getComputedStyle(campo).borderTopColor).toBe(corDoToken('--border'));
    expect(getComputedStyle(grupo).opacity).toBe('0.55');
  });

  it('número com unidade desabilitado', () => {
    render(<NumeroComUnidade rotulo="Consumo alvo" unidade="g/cab/dia" defaultValue="200" disabled />);
    const campo = screen.getByRole('textbox', { name: 'Consumo alvo' });
    const caixa = caixaDoNumero(campo);

    expect(campo).toBeDisabled();
    expect(getComputedStyle(caixa).backgroundColor).toBe(corDoToken('--secondary'));
    expect(getComputedStyle(caixa).borderTopColor).toBe(corDoToken('--border'));
  });
});

describe('ENG-166 · o campo cita o nó do Paper', () => {
  it('a história do Storybook usa o caminho do Paper como título', () => {
    expect(historias.title).toBe(noPaper);
  });
});
