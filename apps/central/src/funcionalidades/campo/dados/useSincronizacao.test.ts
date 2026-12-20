import type { CasosDeUsoDoCampo } from '@central/aplicacao';
import { paraInstante, sucesso, type Instante, type UsuarioParaAutorizar } from '@central/dominio';
import { act, renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { criarCampoDeTeste, IDS_DO_CAMPO } from '../testes/renderizarNoCampo.tsx';
import { ProvedorDoCampo } from './ProvedorDoCampo.tsx';
import { useSincronizacao } from './useSincronizacao.ts';

const USUARIO: UsuarioParaAutorizar = { id: 'usuario-do-campo', vinculos: [], equipeMaxima: [] };
const T1 = paraInstante(Date.parse('2026-12-20T10:00:00.000Z'));
const T2 = paraInstante(Date.parse('2026-12-20T10:01:00.000Z'));
const T3 = paraInstante(Date.parse('2026-12-20T10:02:00.000Z'));
type ResultadoDoSincronizar = Awaited<ReturnType<CasosDeUsoDoCampo['sincronizarCampo']>>;
type ResultadoDasFotos = Awaited<ReturnType<CasosDeUsoDoCampo['enviarFotosDoCampo']>>;

function prepararCampo({ agora = T1 }: { agora?: Instante } = {}) {
  const { campo } = criarCampoDeTeste({ online: false });
  let agoraAtual = agora;
  vi.spyOn(campo, 'agora').mockImplementation(() => agoraAtual);
  const sincronizarCampo = vi.spyOn(campo, 'sincronizarCampo');
  const enviarFotosDoCampo = vi.spyOn(campo, 'enviarFotosDoCampo');
  vi.spyOn(campo.conexao, 'estaOnline').mockReturnValue(false);
  vi.spyOn(campo.conexao, 'estaEmWifi').mockReturnValue(true);
  return {
    sincronizarCampo,
    enviarFotosDoCampo,
    definirAgora: (novo: Instante) => {
      agoraAtual = novo;
    },
    renderizar: (pendentes = 3) =>
      renderHook(() => useSincronizacao(IDS_DO_CAMPO.fazenda, pendentes, USUARIO), {
        wrapper: ({ children }: { children: ReactNode }) => createElement(ProvedorDoCampo, { campo, children }),
      }),
  };
}

describe('useSincronizacao · trava emAndamento e falhas inesperadas (SAA-19)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('solta a trava e marca falha_no_servidor quando sincronizarCampo rejeita', async () => {
    const campo = prepararCampo();
    let rejeitar: (erro: Error) => void = () => undefined;
    const pendente = new Promise<ResultadoDoSincronizar>((_, reject) => {
      rejeitar = reject;
    });
    campo.sincronizarCampo.mockReturnValueOnce(pendente).mockResolvedValueOnce(sucesso(null));
    const { result } = campo.renderizar(3);
    let chamada: Promise<void> | undefined;
    await act(async () => {
      chamada = result.current.sincronizar();
      await Promise.resolve();
    });
    expect(result.current.envio).toEqual({ tipo: 'enviando', ultimoEnvioEm: null, totalNoInicio: 3 });
    await act(async () => {
      rejeitar(new Error('IndexedDB bloqueado'));
      await chamada;
    });
    expect(result.current.envio).toEqual({ tipo: 'falhou', ultimoEnvioEm: null, motivo: 'falha_no_servidor' });
    expect(campo.enviarFotosDoCampo).not.toHaveBeenCalled();
    await act(async () => {
      await result.current.sincronizar();
    });
    expect(campo.sincronizarCampo).toHaveBeenCalledTimes(2);
    expect(result.current.envio).toEqual({ tipo: 'parado', ultimoEnvioEm: new Date(T1).toISOString() });
  });

  it('solta a trava, preserva o último envio e marca falha_no_servidor quando enviarFotosDoCampo rejeita', async () => {
    const campo = prepararCampo();
    campo.sincronizarCampo.mockResolvedValue(sucesso(null));
    campo.enviarFotosDoCampo.mockResolvedValue(sucesso({ enviadas: 0, restantes: 0 }));
    const { result } = campo.renderizar(2);
    await act(async () => {
      await result.current.sincronizar();
    });
    expect(result.current.envio).toEqual({ tipo: 'parado', ultimoEnvioEm: new Date(T1).toISOString() });
    campo.definirAgora(T2);
    let rejeitar: (erro: Error) => void = () => undefined;
    const pendente = new Promise<ResultadoDasFotos>((_, reject) => {
      rejeitar = reject;
    });
    campo.enviarFotosDoCampo
      .mockReturnValueOnce(pendente)
      .mockResolvedValueOnce(sucesso({ enviadas: 0, restantes: 0 }));
    let chamada: Promise<void> | undefined;
    await act(async () => {
      chamada = result.current.sincronizar();
      await Promise.resolve();
    });
    expect(result.current.envio).toEqual({
      tipo: 'enviando',
      ultimoEnvioEm: new Date(T1).toISOString(),
      totalNoInicio: 2,
    });
    await act(async () => {
      rejeitar(new Error('Falha inesperada ao enviar fotos'));
      await chamada;
    });
    expect(result.current.envio).toEqual({
      tipo: 'falhou',
      ultimoEnvioEm: new Date(T1).toISOString(),
      motivo: 'falha_no_servidor',
    });
    campo.definirAgora(T3);
    await act(async () => {
      await result.current.sincronizar();
    });
    expect(campo.sincronizarCampo).toHaveBeenCalledTimes(3);
    expect(campo.enviarFotosDoCampo).toHaveBeenCalledTimes(3);
    expect(result.current.envio).toEqual({ tipo: 'parado', ultimoEnvioEm: new Date(T3).toISOString() });
  });
});
