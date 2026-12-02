import { describe, expect, it } from 'vitest';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import { criarLeitorDaCarteiraEmMemoria, type FazendaEmMemoria } from '../../testes/carteiraEmMemoria.ts';
import { criarAutenticadorEmMemoria } from '../../testes/emMemoria.ts';
import { criarAbrirFazendaDaCarteira } from './abrirFazendaDaCarteira.ts';

const CONSULTOR_A = 'usuario-consultor-a';

const FAZENDA_EXEMPLO: FazendaEmMemoria = {
  fazendaId: 'fazenda-exemplo',
  nome: 'Fazenda Exemplo',
  clienteId: 'cliente-exemplo',
  clienteNome: 'Proprietário A',
};
const FAZENDA_AURORA: FazendaEmMemoria = { ...FAZENDA_EXEMPLO, fazendaId: 'fazenda-aurora', nome: 'Fazenda Aurora' };
const SITIO_BOA_VISTA: FazendaEmMemoria = {
  fazendaId: 'sitio-boa-vista',
  nome: 'Sítio Boa Vista',
  clienteId: 'cliente-boa-vista',
  clienteNome: 'Proprietário B',
};

function montarCenario(falhaAoLer?: FalhaDeConexao) {
  return criarAbrirFazendaDaCarteira({
    autenticador: criarAutenticadorEmMemoria({
      contas: [],
      estadoInicial: { tipo: 'ativa', sessao: { usuarioId: CONSULTOR_A } },
    }),
    carteira: criarLeitorDaCarteiraEmMemoria(
      { [CONSULTOR_A]: [FAZENDA_EXEMPLO, FAZENDA_AURORA, SITIO_BOA_VISTA] },
      falhaAoLer,
    ),
  });
}

describe('D-841 · D-066 · abrir a página da fazenda pela carteira', () => {
  it('abre a fazenda com as fazendas do mesmo cliente para o seletor', async () => {
    const abrirFazendaDaCarteira = montarCenario();

    const aberta = await abrirFazendaDaCarteira('fazenda-exemplo');

    expect(aberta.ok && aberta.valor.fazenda.nome).toBe('Fazenda Exemplo');
    expect(aberta.ok && aberta.valor.fazendasDoCliente.map((fazenda) => fazenda.nome)).toEqual([
      'Fazenda Aurora',
      'Fazenda Exemplo',
    ]);
  });

  it('fazenda sem vínculo com o consultor fica fora da carteira', async () => {
    const abrirFazendaDaCarteira = montarCenario();

    expect(await abrirFazendaDaCarteira('fazenda-de-outro-consultor')).toEqual({
      ok: false,
      erro: { codigo: 'fora_da_carteira' },
    });
  });

  it('sem sinal, devolve a falha de conexão', async () => {
    const abrirFazendaDaCarteira = montarCenario({ codigo: 'falha_no_servidor' });

    expect(await abrirFazendaDaCarteira('fazenda-exemplo')).toEqual({
      ok: false,
      erro: { codigo: 'falha_no_servidor' },
    });
  });
});
