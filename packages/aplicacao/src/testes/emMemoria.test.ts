import { describe, expect, it, vi } from 'vitest';
import {
  verificarContratoDeRepositorioDeDocumentos,
  verificarContratoDeRepositorioDeDocumentosDoAno,
} from './contratos.ts';
import { criarAutenticadorEmMemoria } from './emMemoria.ts';
import {
  criarLeitorDePadroesEmMemoria,
  criarLeitorDePastagemEmMemoria,
  criarLeitorDeRebanhoEmMemoria,
  criarRepositorioDeDocumentosDoAnoEmMemoria,
  criarRepositorioDeDocumentosEmMemoria,
} from './lotacaoEmMemoria.ts';
import {
  FAZENDA_EXEMPLO,
  LOTES_DA_FAZENDA_EXEMPLO,
  PADROES_VIGENTES,
  PASTAGEM_DA_FAZENDA_EXEMPLO,
} from './fazendaExemplo.ts';

describe('ADR 0010 · ENG-218 · autenticador em memória se comporta como o real', () => {
  it('sair encerra a sessão', async () => {
    const autenticador = criarAutenticadorEmMemoria({
      contas: [],
      estadoInicial: { tipo: 'ativa', sessao: { usuarioId: 'usuario-1' } },
    });

    await autenticador.sair();

    expect(await autenticador.lerSessao()).toEqual({ tipo: 'sem_sessao' });
  });

  it('avisa quem observa quando a sessão expira, e para de avisar depois de cancelar', () => {
    const autenticador = criarAutenticadorEmMemoria({ contas: [] });
    const aoTerminar = vi.fn();
    const cancelar = autenticador.observarFimDaSessao(aoTerminar);

    autenticador.expirarSessao();
    cancelar();
    autenticador.expirarSessao();

    expect(aoTerminar).toHaveBeenCalledTimes(1);
  });
});

describe('ADR 0010 · ENG-223 · repositório de documentos em memória cumpre o contrato da porta', () => {
  verificarContratoDeRepositorioDeDocumentos(() => criarRepositorioDeDocumentosEmMemoria());
});

describe('ADR 0010 · ENG-223 · repositório de documentos do ano em memória cumpre o contrato da porta', () => {
  verificarContratoDeRepositorioDeDocumentosDoAno(() => criarRepositorioDeDocumentosDoAnoEmMemoria());
});

describe('ADR 0010 · ENG-218 · leitores em memória da lotação', () => {
  it('fazenda desconhecida não tem pastos, parâmetros, vedações, lotes nem ajuste', async () => {
    const pastagem = criarLeitorDePastagemEmMemoria({ [FAZENDA_EXEMPLO.id]: PASTAGEM_DA_FAZENDA_EXEMPLO });
    const rebanho = criarLeitorDeRebanhoEmMemoria({ [FAZENDA_EXEMPLO.id]: LOTES_DA_FAZENDA_EXEMPLO });
    const padroes = criarLeitorDePadroesEmMemoria(PADROES_VIGENTES, {});

    expect(await pastagem.lerPastos('fazenda-vizinha')).toEqual([]);
    expect(await pastagem.lerParametrosDosPastos('fazenda-vizinha')).toEqual([]);
    expect(await pastagem.lerVedacoes('fazenda-vizinha')).toEqual([]);
    expect(await rebanho.lerLotesAtivos('fazenda-vizinha')).toEqual([]);
    expect(await padroes.lerAjusteDaFazenda(FAZENDA_EXEMPLO.id)).toBeUndefined();
  });

  it('devolve os dados da fazenda e os padrões vigentes', async () => {
    const pastagem = criarLeitorDePastagemEmMemoria({ [FAZENDA_EXEMPLO.id]: PASTAGEM_DA_FAZENDA_EXEMPLO });

    expect(await pastagem.lerPastos(FAZENDA_EXEMPLO.id)).toHaveLength(36);
    expect(await criarLeitorDePadroesEmMemoria(PADROES_VIGENTES, {}).lerPadroesVigentes()).toBe(PADROES_VIGENTES);
  });
});
