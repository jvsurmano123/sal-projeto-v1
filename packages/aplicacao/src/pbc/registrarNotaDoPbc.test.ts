import { sucesso, type UsuarioParaAutorizar } from '@central/dominio';
import { describe, expect, it } from 'vitest';
import { criarRegistrarNotaDoPbc, type NotaDoPbcParaGravar } from './registrarNotaDoPbc.ts';

const FAZENDA = 'fazenda-serra';

const CONSULTORA: UsuarioParaAutorizar = {
  id: 'consultora',
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: FAZENDA }],
  equipeMaxima: ['consultor'],
};

const DONO: UsuarioParaAutorizar = {
  id: 'dono',
  vinculos: [{ papel: 'dono_cliente', fazendaId: FAZENDA }],
  equipeMaxima: [],
};

function montar() {
  const gravadas: NotaDoPbcParaGravar[] = [];
  const registrar = criarRegistrarNotaDoPbc({
    gravacao: {
      registrarNotaDoPbc: (nota) => {
        gravadas.push(nota);
        return Promise.resolve(
          sucesso({
            id: nota.chave,
            fazendaId: nota.fazendaId,
            indicador: nota.indicador,
            texto: nota.texto,
            visibilidade: nota.visibilidade,
            autor: 'Consultora',
            registradaEm: '2026-12-10T12:00:00.000Z',
          }),
        );
      },
    },
  });
  return { registrar, gravadas };
}

const COMANDO = {
  chave: 'chave-1',
  fazendaId: FAZENDA,
  indicador: 'lotacao',
  texto: '  Lotação na meta depois da vedação.  ',
  visibilidade: 'privada',
};

describe('D-165 · registrar nota no PBC', () => {
  it('a consultora vinculada grava a nota com o texto aparado e ela como autora', async () => {
    const { registrar, gravadas } = montar();
    const resultado = await registrar({ ...COMANDO, usuario: CONSULTORA });
    expect(resultado.ok).toBe(true);
    expect(gravadas).toEqual([
      {
        chave: 'chave-1',
        fazendaId: FAZENDA,
        autorId: 'consultora',
        indicador: 'lotacao',
        texto: 'Lotação na meta depois da vedação.',
        visibilidade: 'privada',
      },
    ]);
  });

  it('D-162 · o dono do cliente não escreve nota e nada é gravado', async () => {
    const { registrar, gravadas } = montar();
    expect(await registrar({ ...COMANDO, usuario: DONO })).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_perfil', fazendaId: FAZENDA },
    });
    expect(gravadas).toEqual([]);
  });

  it('nota vazia é recusada antes de gravar', async () => {
    const { registrar, gravadas } = montar();
    expect(await registrar({ ...COMANDO, texto: '  ', usuario: CONSULTORA })).toEqual({
      ok: false,
      erro: { codigo: 'nota_do_pbc_invalida', campo: 'texto' },
    });
    expect(gravadas).toEqual([]);
  });
});
