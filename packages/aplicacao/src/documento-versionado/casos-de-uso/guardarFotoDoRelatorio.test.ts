import { sucesso, type FotoDaVisita, type UsuarioParaAutorizar, type Visita } from '@central/dominio';
import { describe, expect, it } from 'vitest';
import type { FotoReduzida } from '../../gestao/portasDoRelatorioDaVisita.ts';
import { CONSULTOR_DE_OUTRA_FAZENDA, CONSULTOR_RESPONSAVEL, FAZENDA_EXEMPLO } from '../../testes/fazendaExemplo.ts';
import { fotoDeTeste, jpegDeTeste, VISITA, VISITA_ID } from '../testes/relatorioMontadoDeTeste.ts';
import { criarGuardarFotoDoRelatorio } from './guardarFotoDoRelatorio.ts';

const FOTO: FotoReduzida = {
  fazendaId: FAZENDA_EXEMPLO.id,
  visitaId: VISITA_ID,
  fotoId: 'f1',
  largura: 1200,
  altura: 900,
  jpeg: jpegDeTeste(1200, 900),
};

type Base = { readonly visita?: Visita | null; readonly fotos?: ReadonlyArray<FotoDaVisita> };

function montar({ visita = VISITA, fotos = [fotoDeTeste('f1')] }: Base = {}) {
  const guardadas = new Set<string>();
  const guardar = criarGuardarFotoDoRelatorio({
    relatorios: { lerBase: () => Promise.resolve(sucesso({ visita, fotos })) },
    cofre: {
      guardar: (caminho) => {
        const repeticao = guardadas.has(caminho) ? ('ja_guardada' as const) : ('primeira_vez' as const);
        guardadas.add(caminho);
        return Promise.resolve(sucesso(repeticao));
      },
    },
  });
  const enviar = (troca: Partial<FotoReduzida> = {}, usuario: UsuarioParaAutorizar = CONSULTOR_RESPONSAVEL) =>
    guardar({ usuario, foto: { ...FOTO, ...troca } });
  return { enviar, guardadas };
}

describe('SAA-267 · guardar a foto reduzida do relatório', () => {
  it('guarda no caminho da visita e a repetição não vira outra foto', async () => {
    const { enviar, guardadas } = montar();
    const caminho = `${FAZENDA_EXEMPLO.id}/${VISITA_ID}/f1.jpg`;

    expect(await enviar()).toEqual(sucesso({ caminho, repeticao: 'primeira_vez' }));
    expect(await enviar()).toEqual(sucesso({ caminho, repeticao: 'ja_guardada' }));
    expect([...guardadas]).toEqual([caminho]);
  });

  it.each([
    ['foto_invalida', { jpeg: new Uint8Array([1, 2, 3]) }],
    ['foto_grande_demais', { jpeg: jpegDeTeste(1200, 900, 480_001) }],
    ['dimensao_nao_confere', { largura: 1100 }],
    ['dimensao_nao_confere', { jpeg: jpegDeTeste(999, 700), largura: 999, altura: 700 }],
    ['dimensao_nao_confere', { jpeg: jpegDeTeste(1201, 700), largura: 1201, altura: 700 }],
  ])('%s: o servidor lê o arquivo e não confia no que foi declarado', async (codigo, troca) => {
    const { enviar, guardadas } = montar();

    expect(await enviar(troca)).toEqual({ ok: false, erro: { codigo } });
    expect(guardadas.size).toBe(0);
  });

  it.each([
    ['do painel na chegada', { tipoDoEvento: 'odometro_inicial', itemId: null }],
    ['do painel com item declarado', { tipoDoEvento: 'odometro_final', itemId: 'limpo' }],
    ['de uma observação', { tipoDoEvento: 'observacao', itemId: null }],
  ])('nunca aceita a foto %s', async (_nome, troca) => {
    const { enviar, guardadas } = montar({ fotos: [fotoDeTeste('f1', troca)] });

    expect(await enviar()).toEqual({ ok: false, erro: { codigo: 'foto_fora_do_relatorio', fotoId: 'f1' } });
    expect(guardadas.size).toBe(0);
  });

  it('recusa a foto que não é desta visita', async () => {
    expect(await montar({ fotos: [fotoDeTeste('outra')] }).enviar()).toEqual({
      ok: false,
      erro: { codigo: 'foto_fora_do_relatorio', fotoId: 'f1' },
    });
  });

  it('recusa a visita de outra fazenda e quem não tem vínculo', async () => {
    const { enviar } = montar({ visita: { ...VISITA, fazendaId: 'outra' } });

    expect(await enviar()).toEqual({ ok: false, erro: { codigo: 'registro_nao_encontrado' } });
    expect(await montar().enviar({}, CONSULTOR_DE_OUTRA_FAZENDA)).toMatchObject({
      erro: { codigo: 'sem_vinculo_com_a_fazenda' },
    });
  });
});
