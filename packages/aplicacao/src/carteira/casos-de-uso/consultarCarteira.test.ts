import { describe, expect, it } from 'vitest';
import type { EstadoDaSessao, FalhaDeConexao } from '../../autorizacao/portas.ts';
import { criarLeitorDaCarteiraEmMemoria, type FazendaEmMemoria } from '../../testes/carteiraEmMemoria.ts';
import { criarAutenticadorEmMemoria } from '../../testes/emMemoria.ts';
import { criarConsultarCarteira } from './consultarCarteira.ts';

const CONSULTOR_A = 'usuario-consultor-a';
const CONSULTOR_B = 'usuario-consultor-b';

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

function montarCenario(
  estadoInicial: EstadoDaSessao,
  fazendas: Readonly<Record<string, ReadonlyArray<FazendaEmMemoria>>>,
  falhaAoLer?: FalhaDeConexao,
) {
  return criarConsultarCarteira({
    autenticador: criarAutenticadorEmMemoria({ contas: [], estadoInicial }),
    carteira: criarLeitorDaCarteiraEmMemoria(fazendas, falhaAoLer),
  });
}

describe('D-066 · D-715 · consultar a carteira pelo vínculo do consultor', () => {
  it('o consultor A vê só a Fazenda Exemplo, a fazenda do cliente atribuído a ele', async () => {
    const consultarCarteira = montarCenario(sessaoDe(CONSULTOR_A), {
      [CONSULTOR_A]: [FAZENDA_EXEMPLO],
      [CONSULTOR_B]: [SITIO_BOA_VISTA],
    });

    const carteira = await consultarCarteira();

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
        totalDeClientes: 1,
      },
    });
  });

  it('ordena por cliente e depois por fazenda, conta os clientes e não repete fazenda com dois vínculos', async () => {
    const outraDoCliente = { ...FAZENDA_EXEMPLO, fazendaId: 'fazenda-aurora', nome: 'Fazenda Aurora' };
    const consultarCarteira = montarCenario(sessaoDe(CONSULTOR_A), {
      [CONSULTOR_A]: [SITIO_BOA_VISTA, FAZENDA_EXEMPLO, outraDoCliente, FAZENDA_EXEMPLO],
    });

    const carteira = await consultarCarteira();

    expect(carteira.ok && carteira.valor.fazendas.map((fazenda) => fazenda.nome)).toEqual([
      'Fazenda Aurora',
      'Fazenda Exemplo',
      'Sítio Boa Vista',
    ]);
    expect(carteira.ok && carteira.valor.totalDeClientes).toBe(2);
  });

  it('fazenda desativada sai da carteira', async () => {
    const consultarCarteira = montarCenario(sessaoDe(CONSULTOR_A), {
      [CONSULTOR_A]: [FAZENDA_EXEMPLO, { ...SITIO_BOA_VISTA, ativa: false }],
    });

    const carteira = await consultarCarteira();

    expect(carteira.ok && carteira.valor.fazendas.map((fazenda) => fazenda.nome)).toEqual(['Fazenda Exemplo']);
  });

  it('consultor sem atribuição tem a carteira vazia', async () => {
    const consultarCarteira = montarCenario(sessaoDe(CONSULTOR_B), { [CONSULTOR_A]: [FAZENDA_EXEMPLO] });

    expect(await consultarCarteira()).toEqual({ ok: true, valor: { fazendas: [], totalDeClientes: 0 } });
  });

  it('sem sessão, não lê a carteira', async () => {
    const consultarCarteira = montarCenario({ tipo: 'sem_sessao' }, { [CONSULTOR_A]: [FAZENDA_EXEMPLO] });

    expect(await consultarCarteira()).toEqual({ ok: false, erro: { codigo: 'sem_sessao' } });
  });

  it('sem sinal, devolve a falha de conexão para a tela oferecer tentar de novo', async () => {
    const consultarCarteira = montarCenario(sessaoDe(CONSULTOR_A), {}, { codigo: 'sem_conexao' });

    expect(await consultarCarteira()).toEqual({ ok: false, erro: { codigo: 'sem_conexao' } });
  });
});
