import type { CasosDeUsoDoCampo } from '@central/aplicacao';
import { pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { act, render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { ProvedorDoCampo } from '../dados/ProvedorDoCampo.tsx';
import { rotasDoCampo } from '../rotas.tsx';
import { novaFoto, novoItem } from './aparelhoComPendencias.tsx';
import { cofreComPacote, criarCampoDeTeste, IDS_DO_CAMPO as I } from './renderizarNoCampo.tsx';

async function abrirComFotoQueFalhou(rede: 'wifi' | 'sem_wifi') {
  const pacote = pacoteDoCampoDeTeste({ versoes: {} });
  const cofre = await cofreComPacote(pacote);
  const { campo, fotos } = criarCampoDeTeste({ cofre, pacote, online: true });
  const casos: CasosDeUsoDoCampo = {
    ...campo,
    enviarFotosDoCampo: () => new Promise<never>(() => undefined),
    conexao: { ...campo.conexao, estaEmWifi: () => rede === 'wifi' },
  };
  const router = createMemoryRouter(rotasDoCampo(), { initialEntries: [`/campo/${I.fazenda}/pendencias`] });
  render(
    <ProvedorDoCampo campo={casos}>
      <RouterProvider router={router} />
    </ProvedorDoCampo>,
  );
  await screen.findByRole('heading', { level: 1, name: 'Pendências de envio' });
  const item = novoItem({ situacao: 'aceito', enviadoEm: '2026-12-03T14:05:00.000Z' });
  await act(async () => {
    await cofre.enfileirar(item);
    await fotos.cofre.guardar(novaFoto(item.lancamento.id, 'evento_nao_encontrado'));
  });
  return within(await screen.findByRole('region', { name: 'Fotos' }));
}

describe('SAA-263 · foto que falhou só oferece o que dá para fazer', () => {
  it('fora do Wi-Fi diz que tenta sozinho no Wi-Fi e não promete botão', async () => {
    const secao = await abrirComFotoQueFalhou('sem_wifi');
    expect(await secao.findByText('A foto não subiu. Tenta de novo sozinho no Wi-Fi.')).toBeTruthy();
    expect(secao.queryByText(/você pode tentar agora/)).toBeNull();
    expect(secao.queryByRole('button')).toBeNull();
  });

  it('no Wi-Fi a frase vem com o botão', async () => {
    const secao = await abrirComFotoQueFalhou('wifi');
    expect(await secao.findByText('A foto não subiu. Tenta de novo sozinho; você pode tentar agora.')).toBeTruthy();
    expect(secao.getByRole('button', { name: 'Enviar agora' })).toBeTruthy();
  });
});
