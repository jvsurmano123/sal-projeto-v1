import type { CasosDeUsoDoCampo, FotoPendente } from '@central/aplicacao';
import { sucesso } from '@central/dominio';
import { pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { avisoAntesDeSair } from '../componentes/prontidao.ts';
import { ProvedorDoCampo } from '../dados/ProvedorDoCampo.tsx';
import { rotasDoCampo } from '../rotas.tsx';
import { ANA, novaFoto, novoItem } from './aparelhoComPendencias.tsx';
import { cofreComPacote, criarCampoDeTeste, IDS_DO_CAMPO as I } from './renderizarNoCampo.tsx';

type Aparelho = {
  readonly itens?: ReadonlyArray<ReturnType<typeof novoItem>>;
  readonly fotos?: ReadonlyArray<FotoPendente>;
  readonly casos?: Partial<Pick<CasosDeUsoDoCampo, 'sairDoCampo'>>;
};

async function abrirMenu({ itens = [], fotos = [], casos = {} }: Aparelho) {
  const cofre = await cofreComPacote(pacoteDoCampoDeTeste({ versoes: {} }));
  const aparelho = criarCampoDeTeste({ cofre });
  const rotas = [...rotasDoCampo(), { path: '/entrar', element: <p>Tela de entrada</p> }];
  const router = createMemoryRouter(rotas, { initialEntries: [`/campo/${I.fazenda}/menu`] });
  render(
    <ProvedorDoCampo campo={{ ...aparelho.campo, ...casos }}>
      <RouterProvider router={router} />
    </ProvedorDoCampo>,
  );
  await screen.findByRole('button', { name: 'Sair' });
  await act(async () => {
    for (const item of itens) await cofre.enfileirar(item);
    for (const foto of fotos) await aparelho.fotos.cofre.guardar(foto);
  });
  return { cofre, fotos: aparelho.fotos };
}

const SO_ENVIA = 'Só esta conta, ao entrar de novo neste aparelho, envia.';
const ENVIA_OU_CORRIGE = 'Só esta conta, ao entrar de novo neste aparelho, envia ou corrige.';

describe('SAA-263 · o aviso de Sair conta fotos e lançamentos com problema', () => {
  it.each([
    [0, { problemas: 0, fotos: 1 }, `Você tem 1 foto não enviada. Ela fica guardada neste aparelho. ${SO_ENVIA}`],
    [0, { problemas: 0, fotos: 3 }, `Você tem 3 fotos não enviadas. Elas ficam guardadas neste aparelho. ${SO_ENVIA}`],
    [
      0,
      { problemas: 1, fotos: 0 },
      `Você tem 1 lançamento com problema. Ele fica guardado neste aparelho. ${ENVIA_OU_CORRIGE}`,
    ],
    [
      0,
      { problemas: 2, fotos: 0 },
      `Você tem 2 lançamentos com problema. Eles ficam guardados neste aparelho. ${ENVIA_OU_CORRIGE}`,
    ],
    [
      2,
      { problemas: 1, fotos: 3 },
      `Você tem 2 lançamentos não enviados, 1 lançamento com problema e 3 fotos não enviadas. Eles ficam guardados neste aparelho. ${ENVIA_OU_CORRIGE}`,
    ],
  ])('%i na fila e %o', (pendentes, outros, texto) => {
    expect(avisoAntesDeSair(pendentes, outros)).toBe(texto);
  });

  it('com a fila vazia e 3 fotos guardadas, avisa das fotos', async () => {
    const aceito = novoItem({ situacao: 'aceito' });
    const { id } = aceito.lancamento;
    await abrirMenu({ itens: [aceito], fotos: [novaFoto(id), novaFoto(id), novaFoto(id, 'foto_invalida')] });
    expect(await screen.findByText(/^Você tem 3 fotos não enviadas\./)).toBeTruthy();
  });

  it('com 1 recusado e a fila vazia, avisa do problema', async () => {
    await abrirMenu({ itens: [novoItem({ situacao: 'recusado' })] });
    expect(await screen.findByText(/^Você tem 1 lançamento com problema\./)).toBeTruthy();
  });

  it('não conta a foto de outra pessoa', async () => {
    const daAna = novoItem({ ...ANA, situacao: 'aceito' });
    const meu = novoItem({ situacao: 'aceito' });
    await abrirMenu({ itens: [daAna, meu], fotos: [novaFoto(daAna.lancamento.id), novaFoto(meu.lancamento.id)] });
    expect(await screen.findByText(/^Você tem 1 foto não enviada\./)).toBeTruthy();
  });
});

describe('SAA-263 · sair quando algo falha', () => {
  it('libera o botão, avisa, guarda tudo e deixa tentar de novo', async () => {
    const sairDoCampo = vi
      .fn<CasosDeUsoDoCampo['sairDoCampo']>()
      .mockRejectedValueOnce(new Error('banco fechado'))
      .mockResolvedValueOnce(sucesso(null));
    const item = novoItem();
    const { cofre, fotos } = await abrirMenu({
      itens: [item],
      fotos: [novaFoto(item.lancamento.id)],
      casos: { sairDoCampo },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sair' }));
    expect(await screen.findByText('Não deu para sair. Tente de novo.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sair' }).hasAttribute('disabled')).toBe(false);
    expect(await cofre.lerFila(I.fazenda)).toHaveLength(1);
    expect(fotos.fotos()).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Sair' }));
    expect(await screen.findByText('Tela de entrada')).toBeTruthy();
  });
});
