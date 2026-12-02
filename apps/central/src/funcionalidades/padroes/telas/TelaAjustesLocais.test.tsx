import { configure, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel, criarPadroesEmMemoria } from '../../../app/cenarioDeTeste';
import { MENSAGEM_DA_JUSTIFICATIVA } from '../componentes/FormularioDeAjuste.tsx';

const CAMINHO = '/fazendas/fazenda-exemplo/ajustes-locais';

async function abrirNovoAjuste() {
  fireEvent.click(await screen.findByRole('button', { name: '+ Novo ajuste' }));
  return screen.getByRole('form', { name: 'Novo ajuste' });
}

configure({ asyncUtilTimeout: 5_000 });

describe('D-048 · D-916 · T-281 ajuste local com justificativa obrigatória e o padrão ao lado', () => {
  it('sem ajuste, a fazenda segue o padrão em tudo', async () => {
    abrirComoPapel('consultor', CAMINHO);

    expect(await screen.findByRole('heading', { name: 'Esta fazenda segue o Padrão Máxima em tudo' })).toBeTruthy();
    expect(screen.getByRole('tab', { selected: true }).textContent).toBe('Ajustes locais');
  });

  it('mostra o valor do Padrão Máxima com a versão ao lado do valor da fazenda', async () => {
    abrirComoPapel('consultor', CAMINHO);
    const formulario = await abrirNovoAjuste();

    expect(within(formulario).getByText('Parâmetros de manejo v2')).toBeTruthy();
    expect(within(formulario).getByText('5,0 % PV')).toBeTruthy();
    expect(within(formulario).getByRole('textbox', { name: 'Valor desta fazenda' })).toHaveProperty('value', '5,0');
  });

  it('sem justificativa o Salvar fica desligado e o erro aparece ao sair do campo', async () => {
    abrirComoPapel('consultor', CAMINHO);
    const formulario = await abrirNovoAjuste();

    expect(within(formulario).getByRole('button', { name: 'Salvar ajuste' })).toHaveProperty('disabled', true);
    fireEvent.blur(within(formulario).getByRole('textbox', { name: 'Justificativa (obrigatória)' }));
    expect(within(formulario).getByText(MENSAGEM_DA_JUSTIFICATIVA)).toBeTruthy();
  });

  it('salva o ajuste com a justificativa e a tabela mostra padrão, valor, justificativa e situação', async () => {
    const { padroes } = abrirComoPapel('consultor', CAMINHO);
    const formulario = await abrirNovoAjuste();

    fireEvent.change(within(formulario).getByRole('textbox', { name: 'Valor desta fazenda' }), {
      target: { value: '6,0' },
    });
    fireEvent.change(within(formulario).getByRole('textbox', { name: 'Justificativa (obrigatória)' }), {
      target: { value: 'Seca longa no norte do MT' },
    });
    fireEvent.click(within(formulario).getByRole('button', { name: 'Salvar ajuste' }));

    const linha = await screen.findByRole('row', { name: /OF na seca/ });
    expect(linha.textContent).toContain('5,0 % PV');
    expect(linha.textContent).toContain('v2');
    expect(linha.textContent).toContain('6,0 % PV');
    expect(linha.textContent).toContain('"Seca longa no norte do MT"');
    expect(linha.textContent).toContain('Em vigor');
    expect(padroes.ajustes.ajuste('fazenda-exemplo')?.ajuste).toEqual({
      justificativa: 'Seca longa no norte do MT',
      valores: { ofertaDeForragemNaSeca: 0.06 },
    });
    await waitFor(() => {
      expect(screen.queryByRole('form', { name: 'Novo ajuste' })).toBeNull();
    });
  });

  it('D-046 · a diretoria técnica não faz ajuste local: não aparece o Novo ajuste', async () => {
    abrirComoPapel('diretoria_tecnica', CAMINHO);

    expect(await screen.findByRole('heading', { name: 'Esta fazenda segue o Padrão Máxima em tudo' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: '+ Novo ajuste' })).toBeNull();
  });

  it('sem sinal ao salvar: avisa e não perde o que foi digitado', async () => {
    const { padroes } = abrirComoPapel('consultor', CAMINHO);
    const formulario = await abrirNovoAjuste();
    padroes.ajustes.falharAoLer({ codigo: 'sem_conexao' });

    fireEvent.change(within(formulario).getByRole('textbox', { name: 'Justificativa (obrigatória)' }), {
      target: { value: 'Seca longa' },
    });
    fireEvent.click(within(formulario).getByRole('button', { name: 'Salvar ajuste' }));

    expect(await screen.findByText(/Sem sinal: o ajuste não foi salvo/)).toBeTruthy();
    expect(within(formulario).getByRole('textbox', { name: 'Justificativa (obrigatória)' })).toHaveProperty(
      'value',
      'Seca longa',
    );
  });

  it('sem sinal ao abrir os ajustes', async () => {
    const padroes = criarPadroesEmMemoria();
    padroes.ajustes.falharAoLer({ codigo: 'sem_conexao' });
    abrirComoPapel('consultor', CAMINHO, { padroes });

    expect(await screen.findByText('Sem sinal')).toBeTruthy();
  });
});
