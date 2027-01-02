import type { EnvioDaGestao, FotoReduzida } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { desligarFotosDoNavegador, ligarFotosNoNavegador } from '../testes/navegadorComFotos.ts';
import { criarFotosDaVisita } from './fotosDaVisita.ts';

const FOTOS = [
  { id: 'foto-1', caminho: 'f/1.jpg' },
  { id: 'foto-2', caminho: 'f/2.jpg' },
];
const CHAVE = { visitaId: 'visita-1', fazendaId: 'fazenda-exemplo' };

function abrir(guardar = vi.fn<(foto: FotoReduzida) => EnvioDaGestao>(() => Promise.resolve(sucesso(null)))) {
  const abrirEnderecos = (caminhos: ReadonlyArray<string>) =>
    Promise.resolve(sucesso(caminhos.map((caminho) => ({ caminho, endereco: `blob:${caminho}` }))));
  return { guardar, fotos: criarFotosDaVisita({ chave: CHAVE, abrirEnderecos, guardar }) };
}

describe('SAA-267 · fotos do relatório no computador', () => {
  beforeEach(() => {
    window.localStorage.clear();
    ligarFotosNoNavegador();
  });
  afterEach(desligarFotosDoNavegador);

  it('cada foto marcada sobe reduzida uma vez só, também depois de recarregar', async () => {
    const { fotos, guardar } = abrir();
    expect(await fotos.preparar(FOTOS)).toBe('prontas');
    expect(guardar.mock.calls.map(([foto]) => [foto.fotoId, foto.largura, foto.altura])).toEqual([
      ['foto-1', 1200, 900],
      ['foto-2', 1200, 900],
    ]);
    expect(await fotos.preparar(FOTOS)).toBe('prontas');
    const recarregado = abrir(guardar);
    expect(await recarregado.fotos.preparar(FOTOS)).toBe('prontas');
    expect(guardar).toHaveBeenCalledTimes(2);
    recarregado.fotos.esquecerEnviadas();
    await recarregado.fotos.preparar(FOTOS);
    expect(guardar).toHaveBeenCalledTimes(4);
  });

  it('a foto que não subiu é tentada de novo, sem repetir a que já foi', async () => {
    const guardar = vi.fn<(foto: FotoReduzida) => EnvioDaGestao>(() => Promise.resolve(sucesso(null)));
    guardar.mockResolvedValueOnce(falha({ codigo: 'sem_conexao' }));
    const { fotos } = abrir(guardar);
    expect(await fotos.preparar(FOTOS)).toBe('faltam');
    expect(await fotos.preparar(FOTOS)).toBe('prontas');
    expect(guardar.mock.calls.map(([foto]) => foto.fotoId)).toEqual(['foto-1', 'foto-2', 'foto-1']);
  });

  it('a foto que não abre fica marcada como falha e pode ser aberta de novo', async () => {
    const { fotos } = abrir();
    vi.stubGlobal('fetch', () => Promise.reject(new Error('sem sinal')));
    await fotos.abrir(FOTOS.slice(0, 1));
    expect(fotos.ler().get('foto-1')?.situacao).toBe('falhou');
    vi.stubGlobal('fetch', () => Promise.resolve(new Response('foto')));
    await fotos.abrir(FOTOS.slice(0, 1));
    expect(fotos.ler().get('foto-1')?.situacao).toBe('aberta');
  });
});
