import type { FalhaDoPedidoDeGestao } from '@central/aplicacao';
import { decidirRelatorio, falha, sucesso, type RelatorioDaVisita } from '@central/dominio';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONCLUIDA } from '../testes/visitaDeTeste.ts';
import { criarEnvioDoRelatorio } from './envioDoRelatorio.ts';
import { criarGuardaDoRascunho } from './rascunhoDoResumo.ts';
import { criarSalvadorDoResumo, ESPERA_PARA_SALVAR } from './salvadorDoResumo.ts';

const AUTOR = {
  id: CONCLUIDA.consultorId,
  equipeMaxima: [],
  vinculos: [{ papel: 'consultor_responsavel' as const, fazendaId: CONCLUIDA.fazendaId }],
};

function criarServidor() {
  const guardado: { atual: RelatorioDaVisita | null } = { atual: null };
  const falhas: FalhaDoPedidoDeGestao[] = [];
  const chaves: string[] = [];
  const contagem = { ids: 0 };
  const gravar = (resumo: string, lido: string | null) => {
    const comando = { tipo: 'salvar_resumo', resumo, lido } as const;
    const base = { atual: guardado.atual, visita: CONCLUIDA, fotos: [] };
    const decidido = decidirRelatorio(base, comando, { autor: AUTOR, agora: '2026-12-02T15:00:00Z' });
    if (decidido.ok) guardado.atual = decidido.valor;
    return decidido;
  };
  const enviar = criarEnvioDoRelatorio({
    visitaId: CONCLUIDA.id,
    novoId: () => {
      contagem.ids += 1;
      return `chave-${String(contagem.ids)}`;
    },
    canal: ({ chave, comando }) => {
      chaves.push(chave);
      const programada = falhas.shift();
      if (programada !== undefined) return Promise.resolve(falha(programada));
      if (comando.tipo !== 'salvar_resumo') return Promise.resolve(sucesso(null));
      const decidido = gravar(comando.resumo, comando.lido);
      return Promise.resolve(
        decidido.ok ? sucesso(null) : falha({ codigo: 'recusado', motivo: decidido.erro.codigo } as const),
      );
    },
  });
  return { guardado, falhas, chaves, gravar, enviar };
}

function abrir(servidor: ReturnType<typeof criarServidor>) {
  return criarSalvadorDoResumo({
    enviar: servidor.enviar,
    guarda: criarGuardaDoRascunho(CONCLUIDA.id, AUTOR.id),
    reler: () => Promise.resolve({ guardado: servidor.guardado.atual?.resumo ?? null }),
  });
}

describe('SAA-267 · o resumo se salva sozinho', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('salva depois da pausa, uma vez só, com o último texto', async () => {
    const servidor = criarServidor();
    const salvador = abrir(servidor);
    salvador.escrever('Cocho', null);
    salvador.escrever('Cocho curto', null);
    expect(servidor.chaves).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(ESPERA_PARA_SALVAR);
    expect(servidor.guardado.atual?.resumo).toBe('Cocho curto');
    expect(servidor.chaves).toHaveLength(1);
    expect(salvador.ler()).toEqual({ rascunho: null, envio: { tipo: 'parado' } });
  });

  it('sem sinal, o texto fica no aparelho, sobrevive a recarregar e sai com a mesma chave', async () => {
    const servidor = criarServidor();
    servidor.falhas.push({ codigo: 'sem_conexao' }, { codigo: 'sem_conexao' });
    const salvador = abrir(servidor);
    salvador.escrever('Escrito sem sinal', null);
    expect(await salvador.salvarAgora()).toBe('pendente');
    expect(salvador.ler().envio.tipo).toBe('falhou');
    expect(await salvador.salvarAgora()).toBe('pendente');
    expect(new Set(servidor.chaves).size).toBe(1);

    const recarregado = abrir(servidor);
    expect(recarregado.ler().rascunho?.texto).toBe('Escrito sem sinal');
    expect(await recarregado.salvarAgora()).toBe('salvo');
    expect(servidor.guardado.atual?.resumo).toBe('Escrito sem sinal');
    expect(abrir(servidor).ler().rascunho).toBeNull();
  });

  it('registro desatualizado reenvia com chave nova, sem perder nada', async () => {
    const servidor = criarServidor();
    servidor.falhas.push({ codigo: 'registro_desatualizado' }, { codigo: 'registro_desatualizado' });
    const salvador = abrir(servidor);
    salvador.escrever('Cerca caída', null);
    expect(await salvador.salvarAgora()).toBe('salvo');
    expect(new Set(servidor.chaves).size).toBe(3);
    expect(servidor.guardado.atual?.resumo).toBe('Cerca caída');
  });

  it('se outra pessoa mudou o resumo, mostra o outro texto e só grava por cima quando a pessoa escolhe', async () => {
    const servidor = criarServidor();
    const salvador = abrir(servidor);
    servidor.gravar('Texto da Ana', null);
    salvador.escrever('O meu texto', null);
    expect(await salvador.salvarAgora()).toBe('pendente');
    expect(salvador.ler()).toMatchObject({
      rascunho: { texto: 'O meu texto' },
      envio: { tipo: 'mudou', outro: 'Texto da Ana' },
    });
    expect(await salvador.salvarAgora()).toBe('pendente');
    expect(servidor.guardado.atual?.resumo).toBe('Texto da Ana');
    expect(await salvador.ficarCom('Texto da Ana\nO meu texto')).toBe('salvo');
    expect(servidor.guardado.atual?.resumo).toBe('Texto da Ana\nO meu texto');
  });

  it('o que se escreve durante o envio também é salvo', async () => {
    const servidor = criarServidor();
    const salvador = abrir(servidor);
    salvador.escrever('Primeira', null);
    const salvando = salvador.salvarAgora();
    salvador.escrever('Primeira e segunda', null);
    expect(await salvando).toBe('salvo');
    expect(servidor.guardado.atual?.resumo).toBe('Primeira e segunda');
  });
});
