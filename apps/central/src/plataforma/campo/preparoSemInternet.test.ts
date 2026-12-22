import type { UsuarioParaAutorizar } from '@central/dominio';
import { IDS_DO_CAMPO as I, pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fecharAparelhos, montar } from './aparelhoDeTeste.ts';
import { criarLeitorDoPreparo, type RpcDoPacote } from './servidorDoCampoSupabase.ts';

const DA_MAXIMA: UsuarioParaAutorizar = {
  id: 'consultor',
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: I.fazenda }],
  equipeMaxima: ['consultor'],
};
const DA_FAZENDA: UsuarioParaAutorizar = { ...DA_MAXIMA, equipeMaxima: [] };
const PREPARO = {
  fazendaId: I.fazenda,
  geradoEm: '2026-12-02T21:40:00Z',
  ultima: null,
  acoes: [],
  alertas: [],
  pastos: [],
  roteiros: [],
};

function leitor(data: unknown, status = 200) {
  const error = status === 200 ? null : { message: 'x' };
  const rpc = vi.fn<RpcDoPacote>(() => Promise.resolve({ data, error, status }));
  return { rpc, ler: criarLeitorDoPreparo(rpc) };
}

afterEach(fecharAparelhos);

describe('SAA-267 · placares 9 e 21 · leitura do preparo', () => {
  it('devolve o preparo como veio, para ser lido de novo no aparelho', async () => {
    const { ler, rpc } = leitor(PREPARO);
    expect(await ler(I.fazenda, DA_MAXIMA)).toBe(PREPARO);
    expect(rpc).toHaveBeenCalledWith('preparo_da_visita', { p_fazenda_id: I.fazenda });
  });

  it('servidor sem a função, ou resposta fora do formato, vira sem preparo', async () => {
    expect(await leitor(null, 404).ler(I.fazenda, DA_MAXIMA)).toBeNull();
    expect(await leitor({ acoes: 'x' }).ler(I.fazenda, DA_MAXIMA)).toBeNull();
  });

  it('não pergunta para quem é da fazenda', async () => {
    const { ler, rpc } = leitor(PREPARO);
    expect(await ler(I.fazenda, DA_FAZENDA)).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('fica no banco do aparelho sem mudar a versão dele, e a fila guardada continua', async () => {
    const { cofre, banco, lancar, ler } = montar();
    await cofre.guardarPacote(pacoteDoCampoDeTeste({ versoes: {} }));
    const id = await lancar();
    const comPreparo = { ...pacoteDoCampoDeTeste({ versoes: {} }), preparo: PREPARO };
    await cofre.guardarPacote({ ...comPreparo, geradoEm: '2026-12-03T13:00:00.000Z' });
    const campo = await ler();
    expect(campo.preparo).toEqual(PREPARO);
    expect(campo.fila.map(({ lancamento }) => lancamento.id)).toEqual([id]);
    expect(banco.verno).toBe(2);
  });
});
