import { describe, expect, it, vi } from 'vitest';
import {
  verificarContratoDeRepositorioDeDocumentos,
  verificarContratoDeRepositorioDeDocumentosDoAno,
} from './contratos.ts';
import { criarAutoresDoCampoEmMemoria } from './autoresEmMemoria.ts';
import { casosDoContratoDeAutoresDoCampo } from './contratoDeAutoresDoCampo.ts';
import { IDS_DO_CAMPO } from '@central/dominio/testes';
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

describe('ADR 0010 · ENG-223 · autores do campo em memória cumprem o contrato da porta', () => {
  const CENARIO = {
    fazendaId: IDS_DO_CAMPO.fazenda,
    aparelhoId: 'aparelho-do-contrato',
    segredoHash: 'a'.repeat(64),
    ativoComVinculo: 'autor-ativo',
    ativoComVinculoInativo: 'autor-ativo-vinculo-inativo',
    inativoComVinculo: 'autor-inativo',
    inativoSemVinculo: 'autor-inativo-sem-vinculo',
    inexistente: 'autor-inexistente',
  };
  const criar = () =>
    criarAutoresDoCampoEmMemoria({
      [CENARIO.ativoComVinculo]: { perfil: 'vaqueiro', fazendaId: CENARIO.fazendaId },
      [CENARIO.ativoComVinculoInativo]: {
        perfil: 'vaqueiro',
        fazendaId: 'outra-fazenda',
        vinculosInativos: [CENARIO.fazendaId],
      },
      [CENARIO.inativoComVinculo]: { perfil: 'vaqueiro', ativo: false, fazendaId: CENARIO.fazendaId },
      [CENARIO.inativoSemVinculo]: { perfil: 'vaqueiro', ativo: false, fazendaId: 'outra-fazenda' },
    });
  for (const caso of casosDoContratoDeAutoresDoCampo(criar, CENARIO)) it(caso.nome, caso.verificar);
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

    const vazio = { ok: true, valor: [] };
    expect(await pastagem.lerPastos('fazenda-vizinha')).toEqual(vazio);
    expect(await pastagem.lerParametrosDosPastos('fazenda-vizinha')).toEqual(vazio);
    expect(await pastagem.lerVedacoes('fazenda-vizinha')).toEqual(vazio);
    expect(await rebanho.lerLotesAtivos('fazenda-vizinha')).toEqual(vazio);
    expect(await padroes.lerAjusteDaFazenda(FAZENDA_EXEMPLO.id)).toEqual({ ok: true, valor: undefined });
  });

  it('devolve os dados da fazenda e os padrões vigentes', async () => {
    const pastagem = criarLeitorDePastagemEmMemoria({ [FAZENDA_EXEMPLO.id]: PASTAGEM_DA_FAZENDA_EXEMPLO });

    const pastos = await pastagem.lerPastos(FAZENDA_EXEMPLO.id);
    const padroes = await criarLeitorDePadroesEmMemoria(PADROES_VIGENTES, {}).lerPadroesVigentes();

    expect(pastos.ok && pastos.valor).toHaveLength(36);
    expect(padroes).toEqual({ ok: true, valor: PADROES_VIGENTES });
  });
});
