import { describe, expect, it } from 'vitest';
import { diaDeTeste } from '@central/dominio/testes';
import type { EstadoDaSessao, FalhaDeConexao } from '../../autorizacao/portas.ts';
import { criarLeitorDaCarteiraEmMemoria, type FazendaEmMemoria } from '../../testes/carteiraEmMemoria.ts';
import { criarAutenticadorEmMemoria } from '../../testes/emMemoria.ts';
import { criarConsultarCarteira } from './consultarCarteira.ts';

const CONSULTOR_A = 'usuario-consultor-a';
const CONSULTOR_B = 'usuario-consultor-b';
const HOJE = diaDeTeste('2026-12-10');

const SEM_AREA = {
  nutricao: 'sem_base',
  pastagem: 'sem_base',
  sanidade: 'sem_base',
  rebanho: 'sem_base',
  rotina: 'sem_base',
} as const;

const FAZENDA_EXEMPLO: FazendaEmMemoria = {
  fazendaId: 'fazenda-exemplo',
  nome: 'Fazenda Exemplo',
  municipio: 'Nova Xavantina',
  uf: 'MT',
  clienteId: 'cliente-exemplo',
  clienteNome: 'Proprietário A',
};

const SITIO_BOA_VISTA: FazendaEmMemoria = {
  fazendaId: 'sitio-boa-vista',
  nome: 'Sítio Boa Vista',
  clienteId: 'cliente-boa-vista',
  clienteNome: 'Proprietário B',
};

function sessaoDe(usuarioId: string): EstadoDaSessao {
  return { tipo: 'ativa', sessao: { usuarioId } };
}

function montarCenario({
  estadoInicial,
  fazendas,
  falhaAoLer,
  resumo = {},
}: {
  readonly estadoInicial: EstadoDaSessao;
  readonly fazendas: Readonly<Record<string, ReadonlyArray<FazendaEmMemoria>>>;
  readonly falhaAoLer?: FalhaDeConexao;
  readonly resumo?: Parameters<typeof criarLeitorDaCarteiraEmMemoria>[2];
}) {
  return criarConsultarCarteira({
    autenticador: criarAutenticadorEmMemoria({ contas: [], estadoInicial }),
    carteira: criarLeitorDaCarteiraEmMemoria(fazendas, falhaAoLer, resumo),
  });
}

describe('D-066 · D-715 · consultar a carteira pelo vínculo do consultor', () => {
  it('o consultor A vê só a Fazenda Exemplo, a fazenda do cliente atribuído a ele', async () => {
    const consultarCarteira = montarCenario({
      estadoInicial: sessaoDe(CONSULTOR_A),
      fazendas: { [CONSULTOR_A]: [FAZENDA_EXEMPLO], [CONSULTOR_B]: [SITIO_BOA_VISTA] },
    });

    const carteira = await consultarCarteira({ hoje: HOJE });

    expect(carteira).toEqual({
      ok: true,
      valor: {
        fazendas: [
          {
            fazendaId: 'fazenda-exemplo',
            nome: 'Fazenda Exemplo',
            municipio: 'Nova Xavantina',
            uf: 'MT',
            clienteId: 'cliente-exemplo',
            clienteNome: 'Proprietário A',
          },
        ],
        clientes: [
          {
            clienteId: 'cliente-exemplo',
            clienteNome: 'Proprietário A',
            fazendaIds: ['fazenda-exemplo'],
            fazendas: 1,
            saude: null,
            faixa: 'sem_base',
            areas: SEM_AREA,
            renovacaoDia: null,
            renovacaoNota: 'sem contrato',
            renovacaoTom: 'neutro',
            ultimaVisita: null,
            alertas: 0,
          },
        ],
        totalDeClientes: 1,
      },
    });
  });

  it('ordena por cliente e depois por fazenda, conta os clientes e não repete fazenda com dois vínculos', async () => {
    const outraDoCliente = { ...FAZENDA_EXEMPLO, fazendaId: 'fazenda-aurora', nome: 'Fazenda Aurora' };
    const consultarCarteira = montarCenario({
      estadoInicial: sessaoDe(CONSULTOR_A),
      fazendas: { [CONSULTOR_A]: [SITIO_BOA_VISTA, FAZENDA_EXEMPLO, outraDoCliente, FAZENDA_EXEMPLO] },
    });

    const carteira = await consultarCarteira({ hoje: HOJE });

    expect(carteira.ok && carteira.valor.fazendas.map((fazenda) => fazenda.nome)).toEqual([
      'Fazenda Aurora',
      'Fazenda Exemplo',
      'Sítio Boa Vista',
    ]);
    expect(carteira.ok && carteira.valor.totalDeClientes).toBe(2);
    expect(carteira.ok && carteira.valor.clientes.map((cliente) => cliente.clienteNome)).toEqual([
      'Proprietário A',
      'Proprietário B',
    ]);
  });

  it('fazenda desativada sai da carteira', async () => {
    const consultarCarteira = montarCenario({
      estadoInicial: sessaoDe(CONSULTOR_A),
      fazendas: { [CONSULTOR_A]: [FAZENDA_EXEMPLO, { ...SITIO_BOA_VISTA, ativa: false }] },
    });

    const carteira = await consultarCarteira({ hoje: HOJE });

    expect(carteira.ok && carteira.valor.fazendas.map((fazenda) => fazenda.nome)).toEqual(['Fazenda Exemplo']);
  });

  it('consultor sem atribuição tem a carteira vazia', async () => {
    const consultarCarteira = montarCenario({
      estadoInicial: sessaoDe(CONSULTOR_B),
      fazendas: { [CONSULTOR_A]: [FAZENDA_EXEMPLO] },
    });

    expect(await consultarCarteira({ hoje: HOJE })).toEqual({
      ok: true,
      valor: { fazendas: [], clientes: [], totalDeClientes: 0 },
    });
  });

  it('sem sessão, não lê a carteira', async () => {
    const consultarCarteira = montarCenario({
      estadoInicial: { tipo: 'sem_sessao' },
      fazendas: { [CONSULTOR_A]: [FAZENDA_EXEMPLO] },
    });

    expect(await consultarCarteira({ hoje: HOJE })).toEqual({ ok: false, erro: { codigo: 'sem_sessao' } });
  });

  it('sem sinal, devolve a falha de conexão para a tela oferecer tentar de novo', async () => {
    const consultarCarteira = montarCenario({
      estadoInicial: sessaoDe(CONSULTOR_A),
      fazendas: {},
      falhaAoLer: { codigo: 'sem_conexao' },
    });

    expect(await consultarCarteira({ hoje: HOJE })).toEqual({ ok: false, erro: { codigo: 'sem_conexao' } });
  });
});
