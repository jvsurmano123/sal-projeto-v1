import { falha, sucesso } from '@central/dominio';
import { usuarioDoCampo } from '@central/dominio/testes';
import { describe, expect, it } from 'vitest';
import {
  criarGuardarFoto,
  MAXIMO_DE_BYTES_DA_FOTO,
  type FotoDoCampo,
  type FotoParaGravar,
  type RepositorioDasFotos,
} from './guardarFoto.ts';

const usuario = usuarioDoCampo('capataz');
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

function foto(mudancas: Partial<FotoDoCampo> = {}): FotoDoCampo {
  return {
    id: 'foto-1',
    fazendaId: 'fazenda',
    eventoId: 'evento',
    tiradaEm: '2026-12-03T10:00:00.000Z',
    latitude: -15.6,
    longitude: -56.1,
    precisaoM: 8,
    jpeg: JPEG,
    ...mudancas,
  };
}

function repositorio(autor: string | null = usuario.id) {
  const gravadas: FotoParaGravar[] = [];
  const fotos: RepositorioDasFotos = {
    lerAutorDoEvento: () => Promise.resolve(sucesso(autor)),
    lerEventoDaFoto: (id) => Promise.resolve(sucesso(gravadas.find((gravada) => gravada.id === id)?.eventoId ?? null)),
    gravar: (gravacao) => {
      gravadas.push(gravacao);
      return Promise.resolve(sucesso(null));
    },
  };
  return { fotos, gravadas };
}

describe('D-729 · guardar a foto do lançamento', () => {
  it('grava no caminho fazenda/evento/foto.jpg e reenviar a mesma foto não grava de novo', async () => {
    const { fotos, gravadas } = repositorio();
    const guardar = criarGuardarFoto({ fotos });
    expect(await guardar({ usuario, foto: foto() })).toEqual(
      sucesso({ caminho: 'fazenda/evento/foto-1.jpg', repeticao: 'primeira_vez' }),
    );
    expect(await guardar({ usuario, foto: foto() })).toEqual(
      sucesso({ caminho: 'fazenda/evento/foto-1.jpg', repeticao: 'ja_guardada' }),
    );
    expect(gravadas.map(({ caminho, enviadaPor }) => [caminho, enviadaPor])).toEqual([
      ['fazenda/evento/foto-1.jpg', usuario.id],
    ]);
  });

  it('SAA-263 · a mesma foto em outro lançamento não é dada como guardada', async () => {
    const { fotos, gravadas } = repositorio();
    const guardar = criarGuardarFoto({ fotos });
    await guardar({ usuario, foto: foto() });
    expect(await guardar({ usuario, foto: foto({ eventoId: 'corrigido' }) })).toEqual(
      falha({ codigo: 'foto_invalida' }),
    );
    expect(gravadas).toHaveLength(1);
  });

  it('só quem lançou anexa a foto, e o evento precisa já ter chegado', async () => {
    expect(await criarGuardarFoto(repositorio('outra-pessoa'))({ usuario, foto: foto() })).toEqual(
      falha({ codigo: 'foto_de_outra_pessoa' }),
    );
    expect(await criarGuardarFoto(repositorio(null))({ usuario, foto: foto() })).toEqual(
      falha({ codigo: 'evento_nao_encontrado' }),
    );
  });

  it('recusa o que não é JPEG e o que passa de 2 MB, antes de ir ao banco', async () => {
    const { fotos, gravadas } = repositorio();
    const guardar = criarGuardarFoto({ fotos });
    expect(await guardar({ usuario, foto: foto({ jpeg: new Uint8Array([0x89, 0x50, 0x4e, 0x47]) }) })).toEqual(
      falha({ codigo: 'foto_invalida' }),
    );
    const grande = new Uint8Array(MAXIMO_DE_BYTES_DA_FOTO + 1);
    grande.set([0xff, 0xd8, 0xff]);
    expect(await guardar({ usuario, foto: foto({ jpeg: grande }) })).toEqual(falha({ codigo: 'foto_grande_demais' }));
    expect(gravadas).toEqual([]);
  });

  it('sem conexão com o banco devolve a falha para o aparelho tentar depois', async () => {
    const { fotos } = repositorio();
    const semBanco = { ...fotos, gravar: () => Promise.resolve(falha({ codigo: 'sem_conexao' as const })) };
    expect(await criarGuardarFoto({ fotos: semBanco })({ usuario, foto: foto() })).toEqual(
      falha({ codigo: 'sem_conexao' }),
    );
  });
});
