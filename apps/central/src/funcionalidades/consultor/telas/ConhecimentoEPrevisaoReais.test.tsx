import { falha, sucesso } from '@central/dominio';
import { configure, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { abrirComoPapel, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';
import type { ArtigoConcluido, ConsultorReal } from '../portas.ts';
import type { PrevisaoDeNucleoDaCarteira, TrilhaDoConsultor } from '../tipos.ts';

configure({ asyncUtilTimeout: 5_000 });

const TRILHA: TrilhaDoConsultor = {
  origem: 'banco',
  titulo: 'Trilha de formação · v2',
  versaoId: 'versao-2',
  modulos: [
    { id: 'ler-pbc', titulo: 'Como ler o PBC', detalhe: 'Primeiro mês · Consultor novo', situacao: 'concluido' },
    { id: 'pan-seca', titulo: 'Montar o PAN da seca', detalhe: 'Primeiro mês · Consultor novo', situacao: 'novo' },
  ],
};

const PREVISAO: PrevisaoDeNucleoDaCarteira = {
  origem: 'banco',
  meses: ['2026-12', '2027-01'],
  pesoDoSacoKg: null,
  linhas: [
    { id: 'a', cliente: 'Cliente A', nucleo: 'Núcleo Recria 40', quilos: [930, 0], sacos: [32, 0], situacao: 'real' },
    { id: 'b', cliente: 'Cliente A', nucleo: 'Proteinado Seca', quilos: [0, 155], sacos: null, situacao: 'real' },
    { id: 'c', cliente: 'Cliente B', nucleo: null, quilos: [], sacos: [], situacao: 'sem_plano' },
  ],
};

function naoUsado() {
  return Promise.resolve(falha({ codigo: 'falha_no_servidor' as const }));
}

function consultorReal(concluir: (artigo: ArtigoConcluido) => void): ConsultorReal {
  return {
    leitores: {
      lerDespesas: naoUsado,
      lerBusca: naoUsado,
      lerNotificacoes: naoUsado,
      lerCadastroDeClientes: naoUsado,
      lerImplantacao: naoUsado,
      lerPerfil: naoUsado,
      lerTrilha: () => Promise.resolve(sucesso(TRILHA)),
      lerPrevisaoDeNucleo: () => Promise.resolve(sucesso(PREVISAO)),
    },
    comandos: {
      enviarDespesa: naoUsado,
      enviarAnexoDaDespesa: naoUsado,
      enviarMesDasDespesas: naoUsado,
      gerarRelatorioDeReembolso: naoUsado,
      enviarClienteNovo: naoUsado,
      enviarImplantacao: naoUsado,
      enviarPasto: naoUsado,
      marcarAvisosComoLidos: naoUsado,
      abrirFazenda: naoUsado,
      gravarSaldoInicial: naoUsado,
      conviteDeAdmin: { convidarPorEmail: naoUsado, criarSemEmail: naoUsado },
      concluirArtigoDaTrilha: (artigo) => {
        concluir(artigo);
        return Promise.resolve(sucesso(null));
      },
    },
  };
}

const BASE_INDISPONIVEL = {
  lerConhecimento: () => Promise.resolve(falha({ codigo: 'indisponivel', motivo: 'A base ainda não vem do banco.' })),
};

async function abrir(
  caminho: string,
  concluir: (artigo: ArtigoConcluido) => void = vi.fn(),
  exemplosDoConsultor?: typeof BASE_INDISPONIVEL,
) {
  abrirComoPapel('consultor', caminho, {
    flags: CENTRAL_COMPLETA,
    consultor: consultorReal(concluir),
    ...(exemplosDoConsultor === undefined ? {} : { exemplosDoConsultor }),
  });
  await waitFor(() => {
    expect(document.querySelector('[aria-busy="true"]')).toBeNull();
  });
}

describe('T-109 e T-113 · conhecimento e previsão lidos do banco', () => {
  it('T-109 · marcar como concluído grava o artigo na versão vigente da trilha', async () => {
    const concluir = vi.fn();
    await abrir('/conhecimento', concluir);
    expect(await screen.findByText('1 de 2')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Marcar como concluído: Montar o PAN da seca' }));
    expect(await screen.findByText('2 de 2')).toBeTruthy();
    expect(concluir).toHaveBeenCalledWith({ versaoId: 'versao-2', artigoId: 'pan-seca' });
    expect(screen.queryByText(/Exemplo: nada foi gravado/)).toBeNull();
  });

  it('T-109 · materiais e casos continuam marcados como exemplo, separados da trilha real', async () => {
    await abrir('/conhecimento');
    expect(await screen.findByRole('heading', { name: 'Novos na base' })).toBeTruthy();
    expect(screen.getAllByText('Dados de exemplo')).toHaveLength(1);
  });

  it('T-109 · sem leitor da base, a trilha real abre e só Materiais e Casos ficam Indisponível', async () => {
    const concluir = vi.fn();
    await abrir('/conhecimento', concluir, BASE_INDISPONIVEL);
    expect(await screen.findByText('1 de 2')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Novos na base' })).toBeNull();
    expect(screen.queryByText('Indisponível')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Marcar como concluído: Montar o PAN da seca' }));
    expect(await screen.findByText('2 de 2')).toBeTruthy();
    expect(concluir).toHaveBeenCalledWith({ versaoId: 'versao-2', artigoId: 'pan-seca' });
    fireEvent.click(screen.getByRole('tab', { name: 'Materiais técnicos' }));
    expect(await screen.findByText('A base ainda não vem do banco.')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Casos de clientes' }));
    expect(await screen.findByText('A base ainda não vem do banco.')).toBeTruthy();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
  });

  it('T-113 · cliente sem PAN fica "sem plano" e núcleo sem embalagem não vira saco inventado', async () => {
    await abrir('/previsao-de-nucleo');
    expect(await screen.findByText('sem plano')).toBeTruthy();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
    expect(screen.getByRole('button', { name: 'Sacos' })).toBeTruthy();
    expect(screen.getAllByText('sem embalagem').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Quilos' }));
    expect(await screen.findByText('1.085')).toBeTruthy();
    expect(screen.queryByText('≈ 930')).toBeNull();
  });
});
