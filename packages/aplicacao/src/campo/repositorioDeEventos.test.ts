import { diaDeTeste, instanteDeTeste } from '@central/dominio/testes';
import { describe, expect, it } from 'vitest';
import { criarGeradorDeIdDeEventoEmMemoria, criarRepositorioDeEventosEmMemoria } from '../testes/campoEmMemoria.ts';
import { verificarContratoDoRepositorioDeEventos } from '../testes/contratoDoRepositorioDeEventos.ts';

describe('ADR 0007 · ENG-223 · o repositório de eventos em memória cumpre o contrato da porta', () => {
  verificarContratoDoRepositorioDeEventos(() => criarRepositorioDeEventosEmMemoria());
});

describe('ENG-216 · ENG-090 · o gerador de id de evento em memória', () => {
  it('gera ids uuid v7 válidos, em ordem e sem repetir', () => {
    const ids = criarGeradorDeIdDeEventoEmMemoria();

    const gerados = [ids.gerar(), ids.gerar(), ids.gerar()];

    expect(gerados).toEqual([
      '00000000-0000-7000-8000-000000000001',
      '00000000-0000-7000-8000-000000000002',
      '00000000-0000-7000-8000-000000000003',
    ]);
  });
});

describe('ENG-095 · o repositório em memória simula a falta de sinal', () => {
  it('sem conexão, ler e gravar devolvem sem_conexao e nada é gravado', async () => {
    const repositorio = criarRepositorioDeEventosEmMemoria<{ readonly valor: number }>();
    repositorio.cortarConexao();

    const ids = criarGeradorDeIdDeEventoEmMemoria();
    const gravacao = await repositorio.gravar('fazenda-a', {
      tipo: 'fato',
      cabecalho: {
        id: ids.gerar(),
        diaDoFato: diaDeTeste('2026-12-02'),
        registradoEm: instanteDeTeste('2026-12-02T06:40:00-04:00'),
        autorId: 'ana',
      },
      fato: { valor: 1 },
    });

    expect(gravacao).toEqual({ ok: false, erro: { codigo: 'sem_conexao' } });
    expect(await repositorio.lerLivro('fazenda-a')).toEqual({ ok: false, erro: { codigo: 'sem_conexao' } });
    repositorio.voltarConexao();
    expect(await repositorio.lerLivro('fazenda-a')).toEqual({ ok: true, valor: [] });
  });
});
