import { cleanup, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';

import { corDoToken } from '../testes/estilos';
import { BarraDoDocumento, noPaper } from './BarraDoDocumento';
import historias from './BarraDoDocumento.stories';

type Props = ComponentProps<typeof BarraDoDocumento>;

const desenharBarra = (props: Partial<Props> = {}) => {
  const aoSalvar = vi.fn();
  const aoPublicar = vi.fn();
  render(
    <BarraDoDocumento
      documento="PAN 2027"
      alteracoes={6}
      versaoBase={2}
      aoSalvar={aoSalvar}
      aoPublicar={aoPublicar}
      {...props}
    />,
  );
  return { aoSalvar, aoPublicar };
};

const botao = (nome: string) => screen.getByRole('button', { name: nome });

afterEach(() => {
  cleanup();
});

describe('T-290 · D-170 · a barra mostra o estado, as alterações e a versão de base', () => {
  it('mostra o documento, "Rascunho · 6 alterações" e "baseado na v2" com o detalhe', () => {
    desenharBarra({ detalheDaBase: 'entregue 08/11', editando: 'você · trava ativa' });

    expect(screen.getByRole('region', { name: 'Documento PAN 2027' })).toBeTruthy();
    expect(screen.getByText('Rascunho · 6 alterações')).toBeTruthy();
    expect(screen.getByText('baseado na v2 · entregue 08/11')).toBeTruthy();
    expect(screen.getByText('Editando: você · trava ativa')).toBeTruthy();
  });

  it('ENG-053 · o fundo da barra é --background, para o link --primary cumprir 4,5:1', () => {
    desenharBarra();

    expect(getComputedStyle(screen.getByRole('region')).backgroundColor).toBe(corDoToken('--background'));
  });

  it.each([
    [0, 'Rascunho · sem alterações'],
    [1, 'Rascunho · 1 alteração'],
    [1234, 'Rascunho · 1.234 alterações'],
  ])('com %i alterações, escreve "%s"', (alteracoes, texto) => {
    desenharBarra({ alteracoes });

    expect(screen.getByText(texto)).toBeTruthy();
  });

  it('T-220 · D-724 · primeiro documento: "Rascunho novo", "nenhuma versão publicada" e Publicar v1', () => {
    desenharBarra({ versaoBase: null, alteracoes: 0, detalheDaBase: 'primeiro PAN da fazenda' });

    expect(screen.getByText('Rascunho novo')).toBeTruthy();
    expect(screen.getByText('nenhuma versão publicada · primeiro PAN da fazenda')).toBeTruthy();
    expect(botao('Publicar v1')).toBeTruthy();
  });

  it('o estado de rascunho usa o fundo e o texto de atenção, com raio de 3 px', () => {
    desenharBarra();
    const estilo = getComputedStyle(screen.getByText('Rascunho · 6 alterações'));

    expect(estilo.backgroundColor).toBe(corDoToken('--status-warning-soft'));
    expect(estilo.color).toBe(corDoToken('--status-warning'));
    expect(estilo.borderRadius).toBe('3px');
  });
});

describe('T-290 · glossário · Salvar rascunho é secundário e Publicar vN é o principal', () => {
  it('Publicar mostra a próxima versão e chama aoPublicar; Salvar chama aoSalvar', async () => {
    const { aoSalvar, aoPublicar } = desenharBarra();

    await userEvent.click(botao('Publicar v3'));
    await userEvent.click(botao('Salvar rascunho'));

    expect(aoPublicar).toHaveBeenCalledTimes(1);
    expect(aoSalvar).toHaveBeenCalledTimes(1);
  });

  it('Publicar usa o primário e Salvar o secundário com borda input, ambos de 40 px e cantos retos', () => {
    desenharBarra();
    const publicar = getComputedStyle(botao('Publicar v3'));
    const salvar = getComputedStyle(botao('Salvar rascunho'));

    expect(publicar.backgroundColor).toBe(corDoToken('--primary'));
    expect(publicar.color).toBe(corDoToken('--primary-foreground'));
    expect(salvar.backgroundColor).toBe(corDoToken('--card'));
    expect(salvar.borderTopColor).toBe(corDoToken('--input'));
    expect(publicar.height).toBe('40px');
    expect(publicar.borderRadius).toBe('0px');
    expect(salvar.borderRadius).toBe('0px');
  });

  it('o foco pelo teclado mostra o anel de 2 px na cor ring com folga de 2 px', async () => {
    desenharBarra();

    await userEvent.tab();
    const estilo = getComputedStyle(botao('Salvar rascunho'));

    await expect.poll(() => estilo.outlineColor).toBe(corDoToken('--ring'));
    expect(estilo.outlineStyle).toBe('solid');
    expect(estilo.outlineWidth).toBe('2px');
    expect(estilo.outlineOffset).toBe('2px');
  });
});

describe('DESIGN.md 4.1 · carregando: spinner e verbo no gerúndio, sem clique duplo', () => {
  it('publicando mostra "Publicando…", trava os dois botões e marca aria-busy', () => {
    desenharBarra({ acaoEmAndamento: 'publicando' });
    const publicando = botao('Publicando…');

    expect(publicando.getAttribute('aria-busy')).toBe('true');
    expect(publicando.getAttribute('aria-disabled')).toBe('true');
    expect(publicando.querySelector('svg')?.classList).toContain('lucide-loader-circle');
    expect(getComputedStyle(publicando).opacity).toBe('0.85');
    expect(botao('Salvar rascunho').hasAttribute('disabled')).toBe(true);
    expect(screen.getByRole('region').getAttribute('aria-busy')).toBe('true');
  });

  it('salvando mostra "Salvando…" e trava o Publicar', () => {
    desenharBarra({ acaoEmAndamento: 'salvando' });

    expect(botao('Salvando…').getAttribute('aria-busy')).toBe('true');
    expect(botao('Salvando…').getAttribute('aria-disabled')).toBe('true');
    expect(botao('Publicar v3').hasAttribute('disabled')).toBe(true);
    expect(getComputedStyle(botao('Publicar v3')).opacity).toBe('0.5');
  });
});

describe('DESIGN.md 4.1 · D-047 · Publicar desabilitado diz o que falta', () => {
  it('com motivo, Publicar fica desabilitado e descrito pelo motivo', async () => {
    const { aoPublicar } = desenharBarra({ motivoParaNaoPublicar: 'Corrija 1 célula inválida para publicar' });
    const publicar = botao('Publicar v3');
    const motivo = screen.getByText('Corrija 1 célula inválida para publicar');

    expect(publicar.hasAttribute('disabled')).toBe(true);
    expect(publicar.getAttribute('aria-describedby')).toBe(motivo.id);
    await userEvent.click(publicar, { force: true });
    expect(aoPublicar).not.toHaveBeenCalled();
    expect(botao('Salvar rascunho').hasAttribute('disabled')).toBe(false);
  });
});

describe('T-290 · T-294 · ações do documento na barra', () => {
  it('Histórico e Entregar ficam antes de Salvar e Publicar, na ordem do Paper', () => {
    desenharBarra({
      acoes: (
        <>
          <button type="button">Histórico e versões</button>
          <button type="button">Entregar v2</button>
        </>
      ),
    });

    const nomes = screen.getAllByRole('button').map((botao) => botao.textContent);
    expect(nomes).toEqual(['Histórico e versões', 'Entregar v2', 'Salvar rascunho', 'Publicar v3']);
  });
});

describe('ENG-166 · a barra cita o nó do Paper', () => {
  it('a história do Storybook usa o caminho do Paper como título', () => {
    expect(historias.title).toBe(noPaper);
  });
});
