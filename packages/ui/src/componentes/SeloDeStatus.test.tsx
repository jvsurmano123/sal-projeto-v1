import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { cdp } from 'vitest/browser';

import { ESTADOS_DO_SELO, noPaper, SeloDeStatus, type EstadoDoSelo } from './SeloDeStatus';
import historias from './SeloDeStatus.stories';

const PALAVRA_E_ICONE: ReadonlyArray<readonly [EstadoDoSelo, string, string]> = [
  ['ok', 'Na meta', 'lucide-circle-check'],
  ['warning', 'Atenção', 'lucide-triangle-alert'],
  ['danger', 'Crítico', 'lucide-circle-x'],
  ['info', 'Informativo', 'lucide-info'],
  ['estimated', 'Estimado', 'lucide-equal-approximately'],
  ['offline', 'Offline', 'lucide-wifi-off'],
  ['conflict', 'Conflito', 'lucide-git-merge'],
  ['syncing', 'Sincronizando', 'lucide-refresh-cw'],
];

const corDoToken = (token: string) => {
  const amostra = document.createElement('span');
  amostra.style.color = `var(${token})`;
  document.body.append(amostra);
  const cor = getComputedStyle(amostra).color;
  amostra.remove();
  return cor;
};

const seloDaPalavra = (palavra: string) => {
  const selo = screen.getByText(palavra).parentElement;
  if (!selo) throw new Error(`selo da palavra ${palavra} não encontrado`);
  return selo;
};

const iconeDoSelo = (selo: HTMLElement) => {
  const icone = selo.querySelector('svg');
  if (!icone) throw new Error('selo sem ícone');
  return icone;
};

const emularMovimentoReduzido = (valor: 'reduce' | 'no-preference') =>
  cdp().send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: valor }] });

afterEach(async () => {
  cleanup();
  await emularMovimentoReduzido('no-preference');
});

describe('DESIGN.md 2.1 · D-852 · cada estado tem cor, ícone lucide e palavra, nunca só cor', () => {
  it('são oito estados, cada um com palavra e ícone próprios', () => {
    expect(PALAVRA_E_ICONE.map(([estado]) => estado)).toEqual(ESTADOS_DO_SELO);
    expect(new Set(PALAVRA_E_ICONE.map(([, palavra]) => palavra)).size).toBe(8);
    expect(new Set(PALAVRA_E_ICONE.map(([, , icone]) => icone)).size).toBe(8);
  });

  it.each(PALAVRA_E_ICONE)(
    '%s mostra "%s", o ícone %s e a cor do status sobre o fundo suave',
    (estado, palavra, icone) => {
      render(<SeloDeStatus estado={estado} />);
      const selo = seloDaPalavra(palavra);

      expect(iconeDoSelo(selo).classList).toContain(icone);
      expect(iconeDoSelo(selo).getAttribute('aria-hidden')).toBe('true');
      expect(getComputedStyle(selo).color).toBe(corDoToken(`--status-${estado}`));
      expect(getComputedStyle(selo).backgroundColor).toBe(corDoToken(`--status-${estado}-soft`));
    },
  );

  it('D-043 · D-140 · estimado tem borda tracejada na cor do status', () => {
    render(<SeloDeStatus estado="estimated" />);
    const estilo = getComputedStyle(seloDaPalavra('Estimado'));

    expect(estilo.borderStyle).toBe('dashed');
    expect(estilo.borderColor).toBe(corDoToken('--status-estimated'));
  });
});

describe('D-857 · "Aguardando envio" usa o estado offline neutro, nunca o dourado', () => {
  it('a palavra muda e a cor continua a do offline', () => {
    render(<SeloDeStatus estado="offline" palavra="Aguardando envio" />);
    const selo = seloDaPalavra('Aguardando envio');

    expect(iconeDoSelo(selo).classList).toContain('lucide-wifi-off');
    expect(getComputedStyle(selo).color).toBe(corDoToken('--status-offline'));
    expect(getComputedStyle(selo).color).not.toBe(corDoToken('--accent'));
    expect(getComputedStyle(selo).backgroundColor).not.toBe(corDoToken('--accent'));
  });
});

describe('DESIGN.md 5 · AGENTS.md · selo com raio de 3 px', () => {
  it.each(PALAVRA_E_ICONE)('%s tem cantos de 3 px', (estado, palavra) => {
    render(<SeloDeStatus estado={estado} />);
    const selo = seloDaPalavra(palavra);

    expect(getComputedStyle(selo).borderRadius).toBe('3px');
  });
});

describe('DESIGN.md 2.1 · D-743 · sincronizando gira e fica parado com prefers-reduced-motion', () => {
  it('sem preferência, só o ícone de sincronizando gira sem parar', () => {
    render(<SeloDeStatus estado="syncing" />);
    const icone = getComputedStyle(iconeDoSelo(seloDaPalavra('Sincronizando')));

    expect(icone.animationName).toBe('spin');
    expect(icone.animationIterationCount).toBe('infinite');
  });

  it.each(PALAVRA_E_ICONE.filter(([estado]) => estado !== 'syncing'))('%s não tem animação', (estado, palavra) => {
    render(<SeloDeStatus estado={estado} />);
    const selo = seloDaPalavra(palavra);

    expect(getComputedStyle(iconeDoSelo(selo)).animationName).toBe('none');
  });

  it('com movimento reduzido, o ícone fica parado e a palavra termina em "…"', async () => {
    await emularMovimentoReduzido('reduce');
    render(<SeloDeStatus estado="syncing" />);
    const palavra = screen.getByText('Sincronizando');

    expect(getComputedStyle(iconeDoSelo(seloDaPalavra('Sincronizando'))).animationName).toBe('none');
    expect(getComputedStyle(palavra, '::after').content).toBe('"…"');
  });

  it('sem movimento reduzido, a palavra não ganha "…"', () => {
    render(<SeloDeStatus estado="syncing" />);

    expect(getComputedStyle(screen.getByText('Sincronizando'), '::after').content).toBe('none');
  });
});

describe('ENG-166 · o selo cita o nó do Paper', () => {
  it('a história do Storybook usa o caminho do Paper como título', () => {
    expect(historias.title).toBe(noPaper);
  });
});
