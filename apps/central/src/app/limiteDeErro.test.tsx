import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { criarRastreadorEmMemoria } from '@central/aplicacao/testes';
import { LimiteDeErro } from './limiteDeErro.tsx';
import { ProvedorDeRastreio } from './rastreioDaTela.tsx';

let deveFalhar = true;

function FilhoInstavel() {
  if (deveFalhar) throw new Error('falhou ao montar a tela');
  return <p>Tela de volta</p>;
}

afterEach(() => {
  deveFalhar = true;
});

describe('ENG-152 · ENG-059 · erro na raiz das rotas tem tela com saída e vai para o rastreio', () => {
  it('um filho que lança erro mostra a tela de erro e o erro é relatado', async () => {
    const rastreio = criarRastreadorEmMemoria();

    render(
      <ProvedorDeRastreio rastreio={rastreio}>
        <LimiteDeErro>
          <FilhoInstavel />
        </LimiteDeErro>
      </ProvedorDeRastreio>,
    );

    expect(await screen.findByRole('heading', { name: 'Não foi possível abrir esta tela' })).toBeTruthy();
    expect(screen.getByText(/Nada que você lançou foi perdido/)).toBeTruthy();
    expect(rastreio.erros).toHaveLength(1);
  });

  it('"Tentar de novo" remonta a rota', async () => {
    const rastreio = criarRastreadorEmMemoria();

    render(
      <ProvedorDeRastreio rastreio={rastreio}>
        <LimiteDeErro>
          <FilhoInstavel />
        </LimiteDeErro>
      </ProvedorDeRastreio>,
    );

    await screen.findByRole('heading', { name: 'Não foi possível abrir esta tela' });
    deveFalhar = false;

    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(await screen.findByText('Tela de volta')).toBeTruthy();
  });
});
