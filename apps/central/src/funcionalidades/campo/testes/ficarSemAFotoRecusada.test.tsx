import { esquemaDoLancamentoDoCampo } from '@central/contratos';
import { respostasNoAparelho, type FatoDoCampo } from '@central/dominio';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { consultor } from '../modulos/visita/testes/preparoDeTeste.ts';
import { abrirPendencias, novaFoto, novoItem } from './aparelhoComPendencias.tsx';
import { IDS_DO_CAMPO as I } from './renderizarNoCampo.tsx';

const VISITA = '01900000-0000-7000-9000-0000000000f1';
const FOTO = '01900000-0000-7000-9000-0000000000f2';
const RESPONDIDO = {
  situacao: 'problema',
  medidas: [{ pastoId: null, valor: 22.5 }],
  observacao: 'Disputa de manhã',
} as const;
const RESPOSTA: FatoDoCampo = {
  tipo: 'roteiro_item',
  payload: {
    visitaId: VISITA,
    itemId: 'espaco',
    fotoRef: null,
    em: '2026-12-03T12:00:00.000Z',
    ...RESPONDIDO,
    quantidadeDeFotos: 1,
  },
};

const clicar = (nome: string) => fireEvent.click(screen.getByRole('button', { name: nome }));

async function comFotoRecusada(fato?: FatoDoCampo, situacao: 'aceito' | 'rejeitado' = 'aceito') {
  const item = novoItem({ situacao }, fato);
  const foto = { ...novaFoto(item.lancamento.id, 'foto_invalida'), id: FOTO };
  const tela = await abrirPendencias({ itens: [item], fotos: [foto], usuario: consultor('consultor_responsavel') });
  await screen.findByRole('button', { name: 'Tirar outra foto' });
  return tela;
}

describe('SAA-267 · ficar sem a foto recusada em Pendências', () => {
  it('pede confirmação, desconta a foto e mantém a resposta inteira', async () => {
    const { cofre, fotos } = await comFotoRecusada(RESPOSTA);
    clicar('Ficar sem a foto');
    expect(screen.getByText(/A resposta continua como está/)).toBeDefined();
    clicar('Cancelar');
    expect(fotos.fotos()).toHaveLength(1);
    clicar('Ficar sem a foto');
    clicar('Confirmar: ficar sem a foto');
    expect(await screen.findByText('A resposta ficou sem a foto.')).toBeDefined();
    expect(fotos.fotos()).toEqual([]);
    const fila = await cofre.lerFila(I.fazenda);
    expect(fila).toHaveLength(2);
    expect(esquemaDoLancamentoDoCampo.safeParse(fila.at(-1)?.lancamento).error?.issues ?? []).toEqual([]);
    expect(respostasNoAparelho(fila, { visitaId: VISITA, autorId: I.usuario }).get('espaco')).toMatchObject({
      ...RESPONDIDO,
      quantidadeDeFotos: 0,
    });
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Tirar outra foto' })).toBeNull();
    });
  });

  it('se não couber no aparelho, avisa e a foto continua', async () => {
    const { cofre, fotos } = await comFotoRecusada(RESPOSTA);
    vi.spyOn(cofre, 'enfileirar').mockRejectedValue(new Error('sem espaço'));
    clicar('Ficar sem a foto');
    clicar('Confirmar: ficar sem a foto');
    expect((await screen.findByRole('alert')).textContent).toContain('A foto continua aqui.');
    expect(fotos.fotos()).toHaveLength(1);
  });

  it.each([
    ['de outro tipo', undefined, 'aceito'],
    ['rejeitado', RESPOSTA, 'rejeitado'],
  ] as const)('foto de lançamento %s só pode ser trocada', async (_, fato, situacao) => {
    await comFotoRecusada(fato, situacao);
    expect(screen.queryByRole('button', { name: 'Ficar sem a foto' })).toBeNull();
  });
});
