import type { DadosDosLotesDaTelaDeRebanho } from '@central/aplicacao';
import type { PapelDaPessoaNaFazenda } from '@central/dominio';
import { sucesso, type Resultado } from '@central/dominio';
import { configure, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirCentral, ADMIN_DA_FAZENDA_DE_TESTE, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';
import { permissoesDaPessoaNaFazenda } from '../../../app/permissoesDeTeste';
import { exemplosDaCentral } from '../../../plataforma/memoria/exemplos/index.ts';
import { buscaDaFazenda } from '../../../plataforma/supabase/fazendaDoDono/buscaDaFazenda.ts';
import type { LeitoresDaFazendaDoDono } from '../../../plataforma/supabase/fazendaDoDono/index.ts';
import { nutricaoDaFazenda } from '../../../plataforma/supabase/fazendaDoDono/nutricaoDaFazenda.ts';
import { pastagemDaFazenda } from '../../../plataforma/supabase/fazendaDoDono/pastagemDaFazenda.ts';
import { planoTaticoDaFazenda } from '../../../plataforma/supabase/fazendaDoDono/planoTaticoDaFazenda.ts';
import { rebanhoDaFazenda } from '../../../plataforma/supabase/fazendaDoDono/rebanhoDaFazenda.ts';
import type { ErroDeExemplo, ExemplosDaFazenda, LidoDaFazenda } from '../portas.ts';

configure({ asyncUtilTimeout: 5_000 });

const NADA_GRAVADO = /Exemplo: nada foi gravado/;

const TELAS: ReadonlyArray<readonly [string, string]> = [
  ['inicio', 'Serra Dourada'],
  ['rebanho', 'Rebanho'],
  ['pastagem', 'Pastagem'],
  ['nutricao', 'Nutrição e suplementos'],
  ['plano-tatico', 'Plano Tático'],
  ['estoque', 'Estoque e próximas compras'],
  ['entregas', 'Entregas recebidas'],
  ['revisoes', 'Revisões de sincronização'],
  ['documentos', 'Documentos e dossiê'],
  ['despesas', 'Despesas e reembolso'],
  ['linha-do-tempo', 'Linha do tempo'],
  ['distribuicoes', 'Histórico de distribuições'],
  ['busca', 'Busca'],
  ['configuracoes', 'Configurações da fazenda'],
  ['notificacoes', 'Notificações'],
  ['perfil', 'Perfil e preferências'],
];

async function abrir(papel: PapelDaPessoaNaFazenda, trecho: string) {
  const aberto = abrirCentral({
    flags: CENTRAL_COMPLETA,
    caminho: `/fazenda/f1/${trecho}`,
    estadoInicial: { tipo: 'ativa', sessao: { usuarioId: ADMIN_DA_FAZENDA_DE_TESTE.usuarioId } },
    fazendasDaPessoa: [
      {
        fazendaId: 'f1',
        nome: 'Serra Dourada',
        clienteNome: 'Agropecuária',
        papel,
        permissoes: permissoesDaPessoaNaFazenda(papel),
      },
    ],
  });
  await screen.findByRole('navigation', { name: 'Navegação principal' });
  await waitFor(() => {
    expect(document.querySelector('[aria-busy="true"]')).toBeNull();
  });
  return aberto;
}

const DADOS_DO_REBANHO: DadosDosLotesDaTelaDeRebanho = {
  retiros: ['Retiro do Brejão'],
  categorias: ['Vaca com cria'],
  encerrados: 0,
  consumoTotalKgDia: 45,
  lotes: [
    {
      id: 'L-0001',
      nome: 'Vacas paridas do Brejão',
      retiro: 'Retiro do Brejão',
      pasto: 'Pasto do Brejão',
      composicao: 'Vaca com cria 300 · Bezerro ao pé 150',
      categoria: 'Vaca com cria',
      criadoEm: '2026-11-01',
      cabecas: 450,
      ua: 405,
      uaEstimada: 'nao',
      pesoKg: 340,
      pesagemEm: '14/11',
      suplemento: 'Sal mineral 80',
      metaGramas: 100,
      situacao: 'enviado',
    },
    {
      id: 'L-0002',
      nome: 'Touros',
      retiro: 'Retiro do Brejão',
      pasto: 'Pasto do Barreiro',
      composicao: 'Touro 48',
      categoria: 'Touro',
      criadoEm: '2026-11-01',
      cabecas: 48,
      ua: 72,
      uaEstimada: 'sim',
      pesoKg: null,
      pesagemEm: null,
      suplemento: 'Sal mineral 80',
      metaGramas: 120,
      situacao: 'enviado',
    },
  ],
};

function banco<T>(conteudo: T) {
  return (): Promise<Resultado<LidoDaFazenda<T>, ErroDeExemplo>> =>
    Promise.resolve(sucesso({ origem: 'banco' as const, conteudo }));
}

function leitoresDaFazendaReal(): LeitoresDaFazendaDoDono {
  return {
    ...exemplosDaCentral.fazenda,
    lerRebanho: banco(rebanhoDaFazenda(DADOS_DO_REBANHO)),
    lerPastagem: banco(
      pastagemDaFazenda([
        {
          id: 'p1',
          nome: 'Pasto do Brejão',
          retiro: 'Retiro do Brejão',
          areaHa: 349.6,
          areaEfetivaHa: 279.68,
          cabecas: 450,
          lotacaoUaHa: 1.2,
          suporteUaHa: 1,
          vedado: false,
          invasoras: 2,
          poligono: [],
        },
      ]),
    ),
    lerNutricao: banco(
      nutricaoDaFazenda({
        lotes: [
          {
            id: 'lote-1',
            nome: 'Vacas paridas do Brejão',
            lote_composicao: [{ cabecas: 450, categoria_animal: { codigo: 'vaca_com_cria', nome: 'Vaca com cria' } }],
            lote_cocho: [{ suplemento_id: 's1' }],
          },
        ],
        suplementos: [{ id: 's1', nome: 'Sal mineral 80', tipo: 'mineral', consumo_referencia_g: 100 }],
        distribuicoes: [{ payload: { loteId: 'lote-1', suplementoId: 's1', sacos: 9 } }],
        pan: {
          celulas: [
            { categoria: 'vaca_com_cria', mes: 12, celula: { tipo: 'suplemento', suplemento: 's1', consumo: 100 } },
          ],
          suplementos: [{ suplemento: 's1', custoPorKg: 2, pesoDoSaco: 25 }],
        },
        mes: 12,
        pesoDoSacoPadrao: 30,
        vePreco: false,
      }),
    ),
    lerPlanoTatico: banco(
      planoTaticoDaFazenda(
        {
          titulo: 'Plano Tático 2026',
          versaoPublicada: 1,
          alteracoes: 0,
          detalheDaBase: 'conteúdo da versão 1',
          editando: '',
          periodo: '2026',
          capacidadeDoConfinamento: 0,
          sistemaDoConfinamento: '',
          versoes: [],
          sistemas: [{ id: 's1', nome: 'Terminação a pasto', diasPadrao: 90, capacidade: 200, ativo: 'sim' }],
          entradas: [
            {
              id: 'e1',
              data: '2026-12-10',
              sistemaId: 's1',
              cabecas: 200,
              dias: 90,
              situacao: 'realizada',
              saida: '2027-03-10',
              cabecasReais: 180,
            },
          ],
          meses: [],
        },
        '2026-12-10',
      ),
    ),
    lerBusca: banco(
      buscaDaFazenda({
        lotes: [{ id: 'l1', codigo: 'L-0001', nome: 'Vacas paridas do Brejão', pasto: { nome: 'Pasto do Brejão' } }],
        pastos: [{ id: 'p1', nome: 'Pasto do Brejão', retiro: { nome: 'Retiro do Brejão' }, area_oficial_ha: 349.6 }],
        documentos: [{ id: 'd1', tipo: 'pan', ano: 2026 }],
        entregas: [],
      }),
    ),
  };
}

async function abrirComLeitorReal(trecho: string, papel: PapelDaPessoaNaFazenda = 'admin') {
  abrirCentral({
    flags: CENTRAL_COMPLETA,
    caminho: `/fazenda/f1/${trecho}`,
    estadoInicial: { tipo: 'ativa', sessao: { usuarioId: ADMIN_DA_FAZENDA_DE_TESTE.usuarioId } },
    fazendasDaPessoa: [
      {
        fazendaId: 'f1',
        nome: 'Serra Dourada',
        clienteNome: 'Agropecuária',
        papel,
        permissoes: permissoesDaPessoaNaFazenda(papel),
      },
    ],
    fazendaDoDono: leitoresDaFazendaReal(),
  });
  await screen.findByRole('navigation', { name: 'Navegação principal' });
  await waitFor(() => {
    expect(document.querySelector('[aria-busy="true"]')).toBeNull();
  });
}

describe('E10 · as abas do dono leem o banco real, sem o selo de exemplo', () => {
  it('T-210 · o rebanho mostra os lotes semeados e nunca "Dados de exemplo"', async () => {
    await abrirComLeitorReal('rebanho');
    expect(await screen.findByText('Vacas paridas do Brejão')).toBeTruthy();
    expect(screen.getByText('Touros')).toBeTruthy();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
  });

  it('T-230 · a pastagem mostra o pasto, a lotação crítica e o aviso honesto de geometria', async () => {
    await abrirComLeitorReal('pastagem');
    expect(await screen.findByText('Pasto do Brejão')).toBeTruthy();
    expect(screen.getByText('Crítico')).toBeTruthy();
    expect(screen.getByText('Sem área desenhada: os pastos ainda não têm geometria.')).toBeTruthy();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
  });

  it('T-220 · a nutrição mostra o consumo real contra o alvo, sem inventar valor', async () => {
    await abrirComLeitorReal('nutricao');
    expect(await screen.findByText('Sal mineral 80')).toBeTruthy();
    expect(screen.getByText('71')).toBeTruthy();
    expect(screen.getByText('100')).toBeTruthy();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
  });

  it('T-220 · D-054 · quem só lê não recebe a coluna de custo', async () => {
    await abrirComLeitorReal('nutricao', 'leitura');
    expect(await screen.findByText('Sal mineral 80')).toBeTruthy();
    expect(screen.queryByText('Custo/cab/dia')).toBeNull();
    expect(screen.queryByText(/R\$/)).toBeNull();
  });

  it('T-240 · o plano tático mostra o planejado e o realizado do sistema publicado', async () => {
    await abrirComLeitorReal('plano-tatico');
    expect(await screen.findByText('Terminação a pasto')).toBeTruthy();
    expect(screen.getByText('200')).toBeTruthy();
    expect(screen.getByText('180')).toBeTruthy();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
  });

  it('T-111 · a busca do dono lista lote, pasto e documento da fazenda e filtra por tipo', async () => {
    await abrirComLeitorReal('busca');
    expect(await screen.findByText('Lote Vacas paridas do Brejão')).toBeTruthy();
    expect(screen.getByText('PAN 2026')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Pastos' }));
    expect(screen.getByText('Pasto do Brejão')).toBeTruthy();
    expect(screen.queryByText('Lote Vacas paridas do Brejão')).toBeNull();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
  });
});

describe('T-402 · Nova ação na fazenda (D-889)', () => {
  it('o dono cria a ação pela fazenda e ela aparece na lista da hierarquia', async () => {
    abrirCentral({
      flags: CENTRAL_COMPLETA,
      caminho: '/fazenda/f1/acoes',
      estadoInicial: { tipo: 'ativa', sessao: { usuarioId: ADMIN_DA_FAZENDA_DE_TESTE.usuarioId } },
      fazendasDaPessoa: [
        {
          fazendaId: 'f1',
          nome: 'Serra Dourada',
          clienteNome: 'Agropecuária',
          papel: 'admin',
          permissoes: permissoesDaPessoaNaFazenda('admin'),
        },
      ],
      gestao: {
        autor: {
          id: ADMIN_DA_FAZENDA_DE_TESTE.usuarioId,
          equipeMaxima: [],
          vinculos: [{ papel: 'usuario_fazenda', fazendaId: 'f1', perfil: 'admin', retiros: [] }],
        },
        nomes: [{ usuarioId: ADMIN_DA_FAZENDA_DE_TESTE.usuarioId, nome: 'Helena Prado', papel: 'admin' }],
      },
    });
    fireEvent.click(await screen.findByRole('button', { name: '+ Nova ação' }));
    fireEvent.change(await screen.findByLabelText('O que fazer'), {
      target: { value: 'Trocar o cocho do Mata 2' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Criar ação' }));
    expect(await screen.findByText('Trocar o cocho do Mata 2')).toBeTruthy();
  });

  it('quem só lê não vê o botão de criar ação', async () => {
    await abrir('leitura', 'acoes');
    expect(await screen.findByRole('heading', { level: 1, name: 'Ações' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: '+ Nova ação' })).toBeNull();
  });
});

describe('T-400 a T-411 · telas do dono e do gerente com dados de exemplo', () => {
  it.each(TELAS)('%s abre com o título "%s" e o selo de exemplo', async (trecho, titulo) => {
    await abrir('admin', trecho);
    expect(await screen.findByRole('heading', { level: 1, name: titulo })).toBeTruthy();
    expect(screen.getByText('Dados de exemplo')).toBeTruthy();
  });

  it('D-054 · papel só leitura não vê R$ no estoque nem no início', async () => {
    await abrir('leitura', 'estoque');
    expect(await screen.findByText(/Próximas compras/, { selector: 'h2' })).toBeTruthy();
    expect(screen.queryByText(/R\$/)).toBeNull();
    expect(screen.getByText(/sem acesso a valores/)).toBeTruthy();
  });

  it('D-054 · o dono vê os valores do estoque e as cotações do início', async () => {
    await abrir('admin', 'estoque');
    expect((await screen.findAllByText(/R\$/)).length).toBeGreaterThan(0);
  });

  it('T-400 · o início do gerente mostra as aprovações e as cotações; o da leitura, não', async () => {
    await abrir('gerente', 'inicio');
    expect(await screen.findByText('Abrir aprovações →')).toBeTruthy();
    expect(screen.getByText('Cotações · praça mais próxima')).toBeTruthy();
  });

  it('T-400 · leitura não vê aprovações nem cotações e o indicador estimado leva "≈"', async () => {
    await abrir('leitura', 'inicio');
    expect(await screen.findByText('≈ 1,24')).toBeTruthy();
    expect(screen.queryByText('Abrir aprovações →')).toBeNull();
    expect(screen.queryByText('Cotações · praça mais próxima')).toBeNull();
    expect(screen.getByText('sem pesagem')).toBeTruthy();
  });

  it('T-210 · lote sem pesagem aparece como "sem pesagem" e não com número', async () => {
    await abrir('admin', 'rebanho');
    expect(await screen.findByText('sem pesagem')).toBeTruthy();
  });

  it('T-401 · abrir uma entrega e dar nota avisam que nada foi gravado; leitura não vê a nota', async () => {
    await abrir('admin', 'entregas');
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir Fechamento de consumo · outubro 2026' }));
    expect(await screen.findByText(NADA_GRAVADO)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Nota 4 de 5 para Fechamento de consumo · outubro 2026' }));
    expect(screen.getByText(NADA_GRAVADO)).toBeTruthy();
  });

  it('T-401 · papel só leitura não vê os botões de nota', async () => {
    await abrir('leitura', 'entregas');
    expect(await screen.findByRole('button', { name: 'Abrir Fechamento de consumo · outubro 2026' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Nota 4 de 5/ })).toBeNull();
  });

  it('T-404 · decidir um conflito marca como resolvido só na tela', async () => {
    await abrir('admin', 'revisoes');
    fireEvent.click(await screen.findByRole('radio', { name: /Aceitar só A/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar decisão' }));
    expect(await screen.findByText('Resolvido por você: ficou com A.')).toBeTruthy();
    expect(screen.getByText(NADA_GRAVADO)).toBeTruthy();
  });

  it('T-404 · papel só leitura vê o conflito sem botões de decisão', async () => {
    await abrir('leitura', 'revisoes');
    expect(await screen.findByText(/Antes dos dois lançamentos/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Confirmar decisão' })).toBeNull();
  });

  it('T-407 · gerar o dossiê avisa que nada foi gravado e exige uma seção', async () => {
    await abrir('admin', 'documentos');
    fireEvent.click(await screen.findByRole('button', { name: 'Gerar PDF' }));
    expect(await screen.findByText(NADA_GRAVADO)).toBeTruthy();
  });

  it('T-408 · o filtro da linha do tempo esconde os outros tipos', async () => {
    await abrir('admin', 'linha-do-tempo');
    fireEvent.click(await screen.findByRole('button', { name: 'Entregas' }));
    expect(screen.getByText(/Entrega: Fechamento de consumo/)).toBeTruthy();
    expect(screen.queryByText(/Chuva de 18 mm/)).toBeNull();
  });

  it('T-411 · o dono seleciona e exclui lançamentos só na tela', async () => {
    await abrir('admin', 'distribuicoes');
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Selecionar Sede 5 de 30/11 · sáb' }));
    expect(screen.getByText('1 selecionados')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Excluir selecionados' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmar exclusão' }));
    expect(await screen.findByText(NADA_GRAVADO)).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: 'Selecionar Sede 5 de 30/11 · sáb' })).toBeNull();
  });

  it('T-411 · o gerente não vê seleção nem exclusão em massa', async () => {
    await abrir('gerente', 'distribuicoes');
    expect(await screen.findByRole('table', { name: 'Distribuições lançadas' })).toBeTruthy();
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('T-411 · exportar mostra as três saídas e avisa que nada foi gerado', async () => {
    await abrir('admin', 'distribuicoes');
    fireEvent.click(await screen.findByRole('button', { name: 'Exportar' }));
    fireEvent.click(screen.getByRole('button', { name: /Planilha \(XLSX\)/ }));
    expect(await screen.findByText(NADA_GRAVADO)).toBeTruthy();
  });

  it('T-409 · D-641 · a avaliação só envia depois de escolher a nota e grava pela gestão', async () => {
    abrirCentral({
      flags: CENTRAL_COMPLETA,
      caminho: '/fazenda/f1/avaliacao',
      estadoInicial: { tipo: 'ativa', sessao: { usuarioId: ADMIN_DA_FAZENDA_DE_TESTE.usuarioId } },
      fazendasDaPessoa: [
        {
          fazendaId: 'f1',
          nome: 'Serra Dourada',
          clienteNome: 'Agropecuária',
          papel: 'admin',
          permissoes: permissoesDaPessoaNaFazenda('admin'),
        },
      ],
      gestao: {
        autor: {
          id: ADMIN_DA_FAZENDA_DE_TESTE.usuarioId,
          equipeMaxima: [],
          vinculos: [{ papel: 'usuario_fazenda', fazendaId: 'f1', perfil: 'admin', retiros: [] }],
        },
      },
    });
    expect((await screen.findByRole('button', { name: 'Escolha uma nota' })).hasAttribute('disabled')).toBe(true);
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '9' }));
    fireEvent.click(screen.getByRole('button', { name: 'Enviar nota 9' }));
    expect(await screen.findByText(/A sua nota foi enviada/)).toBeTruthy();
  });

  it('T-409 · D-642 · quem não é dono nem gerente não responde', async () => {
    await abrir('leitura', 'avaliacao');
    expect(await screen.findByText(/O seu papel só lê/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Escolha uma nota' })).toBeNull();
  });

  it('T-284 · número inválido nas configurações bloqueia o salvamento', async () => {
    await abrir('admin', 'configuracoes');
    fireEvent.change(await screen.findByLabelText('Peso do saco (kg)'), { target: { value: '0' } });
    expect(screen.getByText('Informe um número maior que zero.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Corrija os números' }).hasAttribute('disabled')).toBe(true);
  });

  it('T-410 · a ajuda é conteúdo fixo e não leva o selo de exemplo', async () => {
    await abrir('admin', 'ajuda');
    expect(await screen.findByRole('heading', { level: 1, name: 'Como podemos ajudar?' })).toBeTruthy();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
  });

  it('T-404 · o gerente vê o conflito mas quem decide é o dono', async () => {
    await abrir('gerente', 'revisoes');
    expect(await screen.findByText(/Quem decide é o dono/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Confirmar decisão' })).toBeNull();
  });

  it('T-410 · a ajuda filtra as perguntas e diz que não há suporte no app', async () => {
    await abrir('admin', 'ajuda');
    fireEvent.change(await screen.findByLabelText('Buscar na ajuda'), { target: { value: 'capataz' } });
    expect(await screen.findByText('O capataz só vê os retiros dele?')).toBeTruthy();
    expect(screen.queryByText(/Como baixo uma entrega/)).toBeNull();
    expect(screen.getByText(/Não há canal de suporte no app/)).toBeTruthy();
  });

  it('T-111 · a busca da fazenda filtra por tipo', async () => {
    await abrir('admin', 'busca');
    fireEvent.click(await screen.findByRole('button', { name: 'Pastos' }));
    expect(screen.getByText('Pasto Mata 2')).toBeTruthy();
    expect(screen.queryByText('Lote Garrote 07')).toBeNull();
  });

  it('T-112 · marcar o aviso como lido só vale na tela', async () => {
    await abrir('admin', 'notificacoes');
    fireEvent.click(await screen.findByRole('button', { name: /Marcar como lida: Entrega nova/ }));
    expect(await screen.findByText(NADA_GRAVADO)).toBeTruthy();
  });

  it('T-007 · o perfil mostra o papel real e o nome real da fazenda', async () => {
    await abrir('gerente', 'perfil');
    expect((await screen.findAllByText('Gerente · Serra Dourada')).length).toBeGreaterThan(0);
  });
});

describe('T-412 · extrato de despesas do dono', () => {
  const VAZIO = {
    cliente: 'Agropecuária',
    competencia: 'novembro de 2026',
    competenciaIso: '2026-11-01',
    itens: [],
    total: 0,
    documentoUrl: null,
  };

  function abrirExtrato(
    papel: PapelDaPessoaNaFazenda,
    lerExtratoDeDespesas: ExemplosDaFazenda['lerExtratoDeDespesas'],
  ) {
    abrirCentral({
      flags: CENTRAL_COMPLETA,
      caminho: '/fazenda/f1/despesas',
      estadoInicial: { tipo: 'ativa', sessao: { usuarioId: ADMIN_DA_FAZENDA_DE_TESTE.usuarioId } },
      fazendasDaPessoa: [
        {
          fazendaId: 'f1',
          nome: 'Serra Dourada',
          clienteNome: 'Agropecuária',
          papel,
          permissoes: permissoesDaPessoaNaFazenda(papel),
        },
      ],
      fazenda: { lerExtratoDeDespesas },
    });
  }

  it('D-054 · quem não vê R$ na fazenda não abre o extrato nem lê valor', async () => {
    await abrir('leitura', 'despesas');
    expect(await screen.findByRole('heading', { level: 1, name: 'Esta área é do dono' })).toBeTruthy();
    expect(screen.queryByText(/R\$/)).toBeNull();
  });

  it('mês sem parte repassada mostra "Sem extrato neste mês" e nenhum PDF', async () => {
    abrirExtrato('admin', () => Promise.resolve(sucesso({ origem: 'banco', conteudo: VAZIO })));
    expect(await screen.findByRole('heading', { name: 'Sem extrato neste mês' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Baixar o PDF do extrato' })).toBeNull();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
  });

  it('com parte repassada mostra data, visita, tipo, valor, recibo e o PDF', async () => {
    abrirExtrato('admin', () =>
      Promise.resolve(
        sucesso({
          origem: 'banco',
          conteudo: {
            cliente: 'Agropecuária',
            competencia: 'novembro de 2026',
            competenciaIso: '2026-11-01',
            itens: [
              {
                id: 'e1',
                data: '27/11',
                visita: 'Fazenda Boa Vista',
                tipo: 'Pedágio',
                valor: 11.7,
                fotoUrl: 'https://central.test/recibo.jpg',
              },
            ],
            total: 11.7,
            documentoUrl: 'https://central.test/extrato.pdf',
          },
        }),
      ),
    );
    expect(await screen.findByText('Fazenda Boa Vista')).toBeTruthy();
    expect(screen.getAllByText(/R\$\s?11,70/).length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: 'Ver recibo' }).getAttribute('href')).toBe(
      'https://central.test/recibo.jpg',
    );
    expect(screen.getByRole('link', { name: 'Baixar o PDF do extrato' }).getAttribute('href')).toBe(
      'https://central.test/extrato.pdf',
    );
  });
});
