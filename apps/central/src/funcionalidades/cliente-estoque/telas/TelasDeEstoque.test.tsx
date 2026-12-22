import type {
  DadosDosSaldosDaTelaDeEstoque,
  ItemDoCatalogoDeInsumos,
  PaginaDoCliente,
  ResultadoDoEnvio,
  ServidorDoCampo,
} from '@central/aplicacao';
import { criarLeitorDeVinculosEmMemoria } from '@central/aplicacao/testes';
import {
  falha,
  sucesso,
  type LancamentoDoCampo,
  type PerfilDaFazenda,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import { pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  abrirComoPapel,
  CHAVE_DE_ENTREGA_DE_TESTE,
  CONSULTOR_DE_TESTE,
  type CenarioDaCentral,
} from '../../../app/cenarioDeTeste';
import { paginaDoClienteDeExemplo } from '../../../app/composicaoDeExemplo';

const BASE = '/fazendas/fazenda-exemplo';

async function abrir(caminho: string, titulo: string) {
  abrirComoPapel('consultor', `${BASE}/${caminho}`);
  expect(await screen.findByRole('heading', { level: 2, name: titulo })).toBeTruthy();
  expect(await screen.findByText('Dados de exemplo')).toBeTruthy();
}

type Comandos = NonNullable<CenarioDaCentral['comandosDoCliente']>;

const semConexao = () => Promise.resolve(falha({ codigo: 'sem_conexao' }));

function comandos(mudancas: Partial<Comandos>): Comandos {
  return {
    salvarProjecaoRebanho: semConexao,
    publicarProjecaoRebanho: semConexao,
    salvarDietaPlanejada: semConexao,
    salvarGiroDeConfinamento: semConexao,
    cadastrarInsumoDoCatalogo: semConexao,
    informarPrecoDaEntrada: semConexao,
    ...mudancas,
  };
}

const PACOTE = pacoteDoCampoDeTeste({
  fazendaId: 'fazenda-exemplo',
  insumos: [
    { id: 'ureia', nome: 'Ureia pecuária', tipo: 'ingrediente', quilos: 1150 },
    { id: 'nucleo-seca-80', nome: 'Núcleo Máxima Seca 80', tipo: 'nucleo', quilos: 8400 },
  ],
  embalagens: [{ id: 'saco-25', insumoId: 'ureia', nome: 'Saco 25 kg', quilos: 25 }],
});

function servidorDeTeste(situacao: ResultadoDoEnvio['situacao']) {
  const registrados: LancamentoDoCampo[] = [];
  const servidor: ServidorDoCampo = {
    lerPacote: () => Promise.resolve(sucesso(PACOTE)),
    registrar: (_, lancamentos) => {
      registrados.push(...lancamentos);
      return Promise.resolve(sucesso(lancamentos.map(({ id }) => ({ id, situacao, erro: null }))));
    },
    decidir: () => Promise.resolve(falha({ codigo: 'sem_conexao' as const })),
    lerSituacoes: () => Promise.resolve(sucesso([])),
    fichaDaBatida: () => Promise.resolve(falha({ codigo: 'sem_conexao' as const })),
  };
  return { servidor, registrados };
}

const MILHO_SEM_CONTAGEM = {
  id: 'milho-grao',
  nome: 'Milho grão',
  tipo: 'insumo' as const,
  unidade: 'kg' as const,
  saldo: 0,
  minimo: 0,
  duraDias: null,
  custoMedio: null,
  custoPor: 't' as const,
  saldoInicial: 'desconhecido' as const,
};

const CATALOGO: ReadonlyArray<ItemDoCatalogoDeInsumos> = [
  { codigo: 'farelo_algodao', nome: 'Farelo de algodão', tipo: 'ingrediente', unidade: 'kg' },
];

function saldosDoBanco() {
  return vi.fn<PaginaDoCliente['estoque']['saldos']>(async (fazendaId) => {
    const lido = await paginaDoClienteDeExemplo.estoque.saldos(fazendaId);
    if (!lido.ok) return lido;
    const conteudo: DadosDosSaldosDaTelaDeEstoque = {
      ...lido.valor.conteudo,
      insumos: [...lido.valor.conteudo.insumos, MILHO_SEM_CONTAGEM],
    };
    return sucesso({ origem: 'real' as const, conteudo });
  });
}

function pessoaDaFazenda(perfil: PerfilDaFazenda): UsuarioParaAutorizar {
  return {
    id: CONSULTOR_DE_TESTE.usuarioId,
    vinculos: [{ papel: 'usuario_fazenda', fazendaId: 'fazenda-exemplo', perfil, retiros: [] }],
    equipeMaxima: [],
  };
}

function abrirSaldos(cenario: {
  readonly perfil?: PerfilDaFazenda;
  readonly servidor: ServidorDoCampo;
  readonly saldos: PaginaDoCliente['estoque']['saldos'];
  readonly comandos?: Comandos;
}) {
  const vinculos =
    cenario.perfil === undefined
      ? {}
      : {
          vinculos: criarLeitorDeVinculosEmMemoria({
            [CONSULTOR_DE_TESTE.usuarioId]: pessoaDaFazenda(cenario.perfil),
          }),
        };
  abrirComoPapel('consultor', `${BASE}/saldos`, {
    ...vinculos,
    servidorDoCampo: cenario.servidor,
    comandosDoCliente: cenario.comandos ?? comandos({}),
    paginaDoCliente: {
      ...paginaDoClienteDeExemplo,
      estoque: {
        ...paginaDoClienteDeExemplo.estoque,
        saldos: cenario.saldos,
        catalogoDeInsumos: () => Promise.resolve(sucesso(CATALOGO)),
      },
    },
  });
}

describe('T-250 · saldos de estoque', () => {
  it('o consultor só lê: classifica os saldos, mostra custos e o saldo inicial desconhecido, sem botões de gravar', async () => {
    const { servidor, registrados } = servidorDeTeste('aceito');
    abrirSaldos({ servidor, saldos: saldosDoBanco() });
    expect(await screen.findByText('Só a fazenda lança o estoque: aqui você acompanha os saldos.')).toBeTruthy();
    const tabela = await screen.findByRole('table', { name: 'Saldos de estoque' });
    expect(within(tabela).getByText('Esgotado')).toBeTruthy();
    expect(within(tabela).getByText('Baixo')).toBeTruthy();
    expect(within(tabela).getByText('R$ 4.180/t')).toBeTruthy();
    expect(within(tabela).getByText('R$ 98,50/sc')).toBeTruthy();
    expect(within(tabela).getByText('saldo inicial desconhecido')).toBeTruthy();
    expect(within(tabela).getByText('Sem contagem')).toBeTruthy();
    expect(screen.getByText('conflito em revisão')).toBeTruthy();
    expect(screen.getByRole('list', { name: 'Consumo de Ureia' })).toBeTruthy();
    for (const nome of ['+ Novo insumo', 'Contagem', 'Ajustar saldo', 'Entrada de estoque']) {
      expect(screen.queryByRole('button', { name: nome })).toBeNull();
    }
    expect(screen.queryByRole('button', { name: 'Entrada de Ureia pecuária' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Ajustar saldo de Ureia pecuária' })).toBeNull();
    expect(registrados).toEqual([]);
  });

  it('a entrada envia o lançamento pela cadeia do campo, informa o preço e recarrega os saldos', async () => {
    const { servidor, registrados } = servidorDeTeste('aceito');
    const saldos = saldosDoBanco();
    const informarPrecoDaEntrada = vi.fn<Comandos['informarPrecoDaEntrada']>(() =>
      Promise.resolve(sucesso({ entradaEventoId: CHAVE_DE_ENTREGA_DE_TESTE })),
    );
    abrirSaldos({ perfil: 'admin', servidor, saldos, comandos: comandos({ informarPrecoDaEntrada }) });

    fireEvent.click(await screen.findByRole('button', { name: 'Entrada de Ureia pecuária' }));
    const dialogo = screen.getByRole('dialog');
    fireEvent.change(within(dialogo).getByLabelText('Embalagem'), { target: { value: 'saco-25' } });
    expect(within(dialogo).getByRole('button', { name: 'Informe a quantidade' }).hasAttribute('disabled')).toBe(true);
    fireEvent.change(within(dialogo).getByLabelText('Quantidade que entrou'), { target: { value: '40' } });
    fireEvent.change(within(dialogo).getByLabelText('Preço por kg (opcional)'), { target: { value: '2,50' } });
    fireEvent.change(within(dialogo).getByLabelText('Observação (nota fiscal)'), { target: { value: 'NF 4512' } });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Registrar entrada' }));

    expect(await screen.findByText('Entrada registrada.')).toBeTruthy();
    expect(registrados).toEqual([
      expect.objectContaining({
        id: CHAVE_DE_ENTREGA_DE_TESTE,
        fazendaId: 'fazenda-exemplo',
        autorId: CONSULTOR_DE_TESTE.usuarioId,
        tipo: 'estoque_entrada',
        payload: { insumoId: 'ureia', embalagemId: 'saco-25', embalagens: 40, observacao: 'NF 4512' },
      }),
    ]);
    expect(informarPrecoDaEntrada).toHaveBeenCalledWith({
      fazendaId: 'fazenda-exemplo',
      entradaEventoId: CHAVE_DE_ENTREGA_DE_TESTE,
      precoKg: 2.5,
    });
    await waitFor(() => {
      expect(saldos).toHaveBeenCalledTimes(2);
    });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a contagem com diferença do gerente fica aguardando aprovação do gerente ou do dono', async () => {
    const { servidor, registrados } = servidorDeTeste('aguardando_aprovacao');
    abrirSaldos({ perfil: 'gerente', servidor, saldos: saldosDoBanco() });

    fireEvent.click(await screen.findByRole('button', { name: 'Contagem' }));
    const dialogo = screen.getByRole('dialog');
    fireEvent.change(within(dialogo).getByLabelText('Insumo'), { target: { value: 'ureia' } });
    fireEvent.change(within(dialogo).getByLabelText('Quilos contados'), { target: { value: '1000' } });
    expect(
      within(dialogo).getByText(
        'Com diferença, o ajuste fica aguardando aprovação do gerente ou do dono e o saldo só muda depois.',
      ),
    ).toBeTruthy();
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Enviar para aprovação' }));

    expect(
      await screen.findByText(
        'Enviado para aprovação: aguardando aprovação do gerente ou do dono. O saldo só muda depois da aprovação.',
      ),
    ).toBeTruthy();
    expect(registrados.map(({ tipo, payload }) => ({ tipo, payload }))).toEqual([
      {
        tipo: 'estoque_ajuste',
        payload: { insumoId: 'ureia', quilosContados: 1000, saldoNaContagem: 1150, motivo: 'Contagem do depósito' },
      },
    ]);
  });

  it('D-054 · D-111 · o suplementador lança entrada sem campo de preço e não ajusta o saldo', async () => {
    const { servidor } = servidorDeTeste('aceito');
    abrirSaldos({ perfil: 'suplementador', servidor, saldos: saldosDoBanco() });

    fireEvent.click(await screen.findByRole('button', { name: 'Entrada de estoque' }));
    const entrada = screen.getByRole('dialog');
    expect(within(entrada).queryByLabelText('Preço por kg (opcional)')).toBeNull();
    fireEvent.click(within(entrada).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('button', { name: 'Ajustar saldo' })).toBeNull();
  });

  it('o novo insumo nasce do catálogo vigente e a tela não tem mais nada simulado', async () => {
    const { servidor } = servidorDeTeste('aceito');
    const cadastrarInsumoDoCatalogo = vi.fn<Comandos['cadastrarInsumoDoCatalogo']>(() =>
      Promise.resolve(sucesso({ insumoId: 'novo' })),
    );
    abrirSaldos({
      perfil: 'admin',
      servidor,
      saldos: saldosDoBanco(),
      comandos: comandos({ cadastrarInsumoDoCatalogo }),
    });

    fireEvent.click(await screen.findByRole('button', { name: '+ Novo insumo' }));
    const dialogo = screen.getByRole('dialog');
    fireEvent.click(await within(dialogo).findByRole('button', { name: 'Cadastrar insumo' }));
    await waitFor(() => {
      expect(cadastrarInsumoDoCatalogo).toHaveBeenCalledWith({
        fazendaId: 'fazenda-exemplo',
        codigo: 'farelo_algodao',
      });
    });
    expect(await screen.findByText(/^Insumo cadastrado\./)).toBeTruthy();
    expect(screen.queryByText(/ainda não grava/)).toBeNull();
    expect(screen.queryByText('Indisponível')).toBeNull();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
    expect(screen.queryByRole('button', { name: '+ Nova batida' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Mais ações de/ })).toBeNull();
  });
});

describe('T-251 · projeção de insumos', () => {
  it('mostra a data de compra por insumo e abre o cálculo por categoria', async () => {
    await abrir('projecao-de-insumos', 'Projeção de insumos');
    expect(screen.getByText('20/01 · 5.000 kg')).toBeTruthy();
    expect(screen.getByText('hoje · esgotado')).toBeTruthy();
    expect(screen.getByText('Desembolso (R$)')).toBeTruthy();
    expect(screen.getByText('até 02/12')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ver cálculo de Núcleo Máxima Seca 80' }));
    const gaveta = screen.getByRole('dialog');
    expect(within(gaveta).getByText('Total: ≈ 10.200 kg')).toBeTruthy();
  });
});

describe('T-252 · tabela de preços', () => {
  it('sinaliza preço desatualizado, abre o histórico e simula novo preço', async () => {
    await abrir('tabela-de-precos', 'Tabela de preços do cliente');
    const tabela = screen.getByRole('table', { name: 'Tabela de preços do cliente' });
    expect(within(tabela).getAllByText(/· velho/).length).toBe(2);
    expect(within(tabela).getAllByText('3 versões →').length).toBe(2);
    fireEvent.click(screen.getByRole('button', { name: 'Ver histórico de Ureia pecuária' }));
    expect(within(screen.getByRole('dialog')).getByText('R$ 2.800,00 / t')).toBeTruthy();
  });

  it('exige preço e data para salvar um novo preço', async () => {
    await abrir('tabela-de-precos', 'Tabela de preços do cliente');
    fireEvent.click(screen.getByRole('button', { name: '+ Novo preço' }));
    const dialogo = screen.getByRole('dialog');
    expect(within(dialogo).getByRole('button', { name: 'Informe o preço' }).hasAttribute('disabled')).toBe(true);
    fireEvent.change(within(dialogo).getByLabelText('Preço'), { target: { value: '3100' } });
    fireEvent.change(within(dialogo).getByLabelText('Vale desde (dd/mm/aaaa)'), { target: { value: '03/12/2026' } });
    expect(within(dialogo).getByRole('button', { name: 'Salvar preço' }).hasAttribute('disabled')).toBe(false);
  });
});
