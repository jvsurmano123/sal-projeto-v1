import { respostasNoAparelho, sucesso, type PayloadsDoCampo, type UsuarioParaAutorizar } from '@central/dominio';
import { HOJE_NO_CAMPO, IDS_DO_CAMPO as I, pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { describe, expect, it, vi } from 'vitest';
import {
  AGORA_NO_CAMPO,
  criarCofreDeFotosEmMemoria,
  criarCofreDoCampoEmMemoria,
  criarGeradorDeIdEmMemoria,
  criarRelogioEmMemoria,
} from '../../testes/index.ts';
import { criarFicarSemAFoto } from './ficarSemAFoto.ts';
import { criarGuardarFotoNoCampo } from './fotosDoCampo.ts';
import { criarLancarNoCampo } from './lancarNoCampo.ts';

type Resposta = PayloadsDoCampo['roteiro_item'];

const VISITA = '01900000-0000-7000-9000-0000000000f1';
const RESPOSTA: Resposta = {
  visitaId: VISITA,
  itemId: 'espaco',
  situacao: 'problema',
  fotoRef: null,
  em: '2026-12-03T12:00:00.000Z',
  medidas: [{ pastoId: null, valor: 22.5 }],
  observacao: 'Disputa de manhã',
  quantidadeDeFotos: 1,
};
const usuario: UsuarioParaAutorizar = {
  id: I.usuario,
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: I.fazenda }],
  equipeMaxima: [],
};
const AUTOR = { usuario, fazendaId: I.fazenda, diaFato: HOJE_NO_CAMPO };

async function montar(codigo: string | null = 'foto_invalida', payload: Resposta = RESPOSTA) {
  const cofre = criarCofreDoCampoEmMemoria();
  await cofre.guardarPacote(pacoteDoCampoDeTeste());
  const fotos = criarCofreDeFotosEmMemoria();
  const relogio = criarRelogioEmMemoria(AGORA_NO_CAMPO);
  const ids = criarGeradorDeIdEmMemoria('01900000-0000-7000-9000');
  const lancar = criarLancarNoCampo({ cofre, relogio, ids });
  const responder = async (resposta: Resposta) => {
    const lancado = await lancar({ ...AUTOR, fato: { tipo: 'roteiro_item', payload: resposta } });
    if (!lancado.ok) throw new Error(lancado.erro.codigo);
    return lancado.valor.id;
  };
  const lancamentoId = await responder(payload);
  const localizacao = { latitude: null, longitude: null, precisaoM: null };
  const guardar = criarGuardarFotoNoCampo({ cofre: fotos.cofre, relogio, ids });
  const tirada = await guardar({ fazendaId: I.fazenda, eventoId: lancamentoId, jpegBase64: 'AAAA', ...localizacao });
  const foto = tirada.ok ? tirada.valor : null;
  if (foto === null) throw new Error('sem foto');
  if (codigo !== null) await fotos.cofre.marcar(foto.id, 'falhou', { codigo, campo: null });
  const ficarSem = criarFicarSemAFoto({ cofre, cofreFotos: fotos.cofre, relogio, ids });
  const lerFila = () => cofre.lerFila(I.fazenda);
  return {
    fotos,
    foto,
    responder,
    lerFila,
    ficarSem: () => ficarSem({ ...AUTOR, foto, lancamentoId }),
    resposta: async () => respostasNoAparelho(await lerFila(), { visitaId: VISITA, autorId: usuario.id }).get('espaco'),
  };
}

const INTEIRA = { situacao: 'problema', medidas: RESPOSTA.medidas, observacao: 'Disputa de manhã' };

describe('SAA-267 · ficar sem a foto que o servidor recusou', () => {
  it('desconta a foto, tira do aparelho e mantém a resposta', async () => {
    const aparelho = await montar();
    expect(await aparelho.ficarSem()).toEqual(sucesso(null));
    expect(aparelho.fotos.fotos()).toEqual([]);
    expect(await aparelho.resposta()).toMatchObject({ ...INTEIRA, em: RESPOSTA.em, quantidadeDeFotos: 0 });
    expect((await aparelho.lerFila()).at(-1)?.lancamento).toMatchObject({
      id: aparelho.foto.id,
      payload: { ...INTEIRA, quantidadeDeFotos: 0, fotosDescartadas: 1 },
    });
  });

  it('se parar no meio, tentar de novo não desconta duas vezes', async () => {
    const aparelho = await montar();
    await aparelho.responder({ ...RESPOSTA, em: '2026-12-03T12:10:00.000Z' });
    vi.spyOn(aparelho.fotos.cofre, 'descartar').mockRejectedValueOnce(new Error('parou'));
    await expect(aparelho.ficarSem()).rejects.toThrow('parou');
    expect(aparelho.fotos.fotos()).toHaveLength(1);
    expect(await aparelho.ficarSem()).toEqual(sucesso(null));
    expect(await aparelho.lerFila()).toHaveLength(3);
    expect(await aparelho.resposta()).toMatchObject({ quantidadeDeFotos: 1 });
  });

  it('a resposta trocada depois da foto continua valendo', async () => {
    const aparelho = await montar();
    const trocada = { situacao: 'ok', medidas: [{ pastoId: null, valor: 31 }], observacao: '' } as const;
    await aparelho.responder({ ...RESPOSTA, ...trocada, em: '2026-12-03T12:10:00.000Z', quantidadeDeFotos: 0 });
    await aparelho.ficarSem();
    expect(await aparelho.resposta()).toMatchObject({ ...trocada, quantidadeDeFotos: 0 });
  });

  it('resposta antiga, sem a quantidade, só perde a foto', async () => {
    const aparelho = await montar('foto_grande_demais', { ...RESPOSTA, quantidadeDeFotos: undefined });
    expect(await aparelho.ficarSem()).toEqual(sucesso(null));
    expect(await aparelho.lerFila()).toHaveLength(1);
    expect(aparelho.fotos.fotos()).toEqual([]);
  });

  it.each([null, 'falha_no_servidor'])('foto que ainda pode subir não é descartada: %s', async (codigo) => {
    const aparelho = await montar(codigo);
    expect(await aparelho.ficarSem()).toEqual({ ok: false, erro: { codigo: 'foto_sem_defeito' } });
    expect(await aparelho.lerFila()).toHaveLength(1);
    expect(aparelho.fotos.fotos()).toHaveLength(1);
  });
});
