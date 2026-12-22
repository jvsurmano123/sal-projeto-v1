import type { CofreDoCampo } from '@central/aplicacao';
import { esquemaDoLancamentoDoCampo } from '@central/contratos';
import { respostasNoAparelho } from '@central/dominio';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { comprimirParaJpeg } from '../../../componentes/fotoDoCelular.ts';
import { abrir, esperarNaFila, I } from '../../rotina/testes/apoio.ts';
import { consultor, desligarGps, ligarGps, pacoteDaVisita, preparoCru } from './preparoDeTeste.ts';

vi.mock('../../../componentes/fotoDoCelular.ts', () => ({ comprimirParaJpeg: vi.fn() }));

const RESPONDIDO = {
  situacao: 'problema',
  medidas: [{ pastoId: null, valor: 22.5 }],
  observacao: 'Disputa de manhã',
};
const SEM_ESPACO = new Error('sem espaço');

const preencher = (rotulo: string, valor: string) =>
  fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } });
const salvar = () => fireEvent.click(screen.getByRole('button', { name: 'Salvar item' }));

async function responderComFoto(sinal: 'com_sinal' | 'sem_sinal' = 'sem_sinal') {
  const usuario = consultor('consultor_responsavel');
  const online = sinal === 'com_sinal';
  const aberta = await abrir('visita/nova', { usuario, online, pacote: pacoteDaVisita({ preparo: preparoCru() }) });
  fireEvent.click(await screen.findByRole('button', { name: 'Fazer check-in' }));
  fireEvent.click(await screen.findByRole('button', { name: /Espaço de cocho/ }));
  preencher('Quanto mediu?', '22,5');
  preencher('O que você viu (opcional)', 'Disputa de manhã');
  fireEvent.click(screen.getByRole('radio', { name: 'Problema' }));
  const camera = aberta.container.querySelector('li input[type="file"]');
  if (camera === null) throw new Error('faltou a câmera do item');
  fireEvent.change(camera, { target: { files: [new File(['foto'], 'foto.jpg', { type: 'image/jpeg' })] } });
  await screen.findByRole('img');
  return { ...aberta, autorId: usuario.id };
}

async function respostaGuardada(cofre: CofreDoCampo, autorId: string) {
  const fila = await cofre.lerFila(I.fazenda);
  for (const { lancamento } of fila) expect(esquemaDoLancamentoDoCampo.safeParse(lancamento).success).toBe(true);
  const aberta = fila.map(({ lancamento }) => lancamento).find(({ tipo }) => tipo === 'visita_aberta');
  if (aberta?.tipo !== 'visita_aberta') throw new Error('faltou a chegada');
  return respostasNoAparelho(fila, { visitaId: aberta.payload.visitaId, autorId }).get('espaco');
}

beforeEach(() => {
  ligarGps();
  vi.mocked(comprimirParaJpeg).mockResolvedValue('AAAA');
});
afterEach(() => {
  cleanup();
  window.localStorage.clear();
  desligarGps();
});

describe('SAA-267 · a resposta conta só a foto que ficou no aparelho', () => {
  it('foto guardada vai com a própria resposta, em um lançamento só', async () => {
    const { cofre, fotos, autorId } = await responderComFoto();
    salvar();
    const resposta = (await esperarNaFila(cofre, 2)).at(-1);
    expect(await respostaGuardada(cofre, autorId)).toMatchObject({ ...RESPONDIDO, quantidadeDeFotos: 1 });
    expect(fotos.fotos()).toMatchObject([{ eventoId: resposta?.id, jpegBase64: 'AAAA' }]);
  });

  it.each([
    ['sem_sinal', 'aguardando_envio'],
    ['com_sinal', 'aceito'],
  ] as const)(
    'ficar sem a foto deixa a resposta inteira e sem foto a esperar: %s, resposta %s',
    async (sinal, situacao) => {
      const { cofre, fotos, autorId } = await responderComFoto(sinal);
      vi.spyOn(fotos.cofre, 'guardar').mockRejectedValue(SEM_ESPACO);
      salvar();
      const desistir = await screen.findByRole('button', { name: 'Ficar sem a foto' });
      await waitFor(async () => {
        const situacoes = (await cofre.lerFila(I.fazenda)).map(({ situacao }) => situacao);
        expect(situacoes).toEqual([situacao, situacao]);
      });
      fireEvent.click(desistir);
      await waitFor(() => {
        expect(screen.queryByRole('region', { name: 'Foto não guardada' })).toBeNull();
      });
      expect(await respostaGuardada(cofre, autorId)).toMatchObject({ ...RESPONDIDO, quantidadeDeFotos: 0 });
      expect(fotos.fotos()).toEqual([]);
    },
  );

  it('se tentar de novo der certo, a foto passa a contar uma vez', async () => {
    const { cofre, fotos, autorId } = await responderComFoto();
    vi.spyOn(fotos.cofre, 'guardar').mockRejectedValueOnce(SEM_ESPACO).mockRejectedValueOnce(SEM_ESPACO);
    salvar();
    fireEvent.click(await screen.findByRole('button', { name: 'Tentar de novo' }));
    await waitFor(() => {
      expect(fotos.cofre.guardar).toHaveBeenCalledTimes(2);
    });
    expect(await respostaGuardada(cofre, autorId)).toMatchObject({ quantidadeDeFotos: 0 });
    fireEvent.click(await screen.findByRole('button', { name: 'Tentar de novo' }));
    const respondida = (await esperarNaFila(cofre, 3)).at(1);
    expect(await respostaGuardada(cofre, autorId)).toMatchObject({ ...RESPONDIDO, quantidadeDeFotos: 1 });
    expect(fotos.fotos()).toMatchObject([{ eventoId: respondida?.id }]);
  });

  it('resposta que não coube guarda a mesma foto para a próxima tentativa', async () => {
    const { cofre, fotos, autorId } = await responderComFoto();
    vi.spyOn(cofre, 'enfileirar').mockRejectedValueOnce(SEM_ESPACO);
    salvar();
    await screen.findByRole('alert');
    expect(screen.queryByRole('region', { name: 'Foto não guardada' })).toBeNull();
    salvar();
    const resposta = (await esperarNaFila(cofre, 2)).at(-1);
    expect(await respostaGuardada(cofre, autorId)).toMatchObject({ ...RESPONDIDO, quantidadeDeFotos: 1 });
    expect(fotos.fotos()).toMatchObject([{ eventoId: resposta?.id }]);
  });
});
