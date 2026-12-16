import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { sucesso } from '@central/dominio';
import { abrirComoPapel, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';
import type { AprovacoesDeExemplo } from '../portas.ts';
import type { CarteiraDaRegiaoDeExemplo, EquipeDeExemplo } from '../tipos.ts';

const TELAS = [
  ['/gestao/equipe', 'Equipe', 'gestor'],
  ['/gestao/pessoas', 'Equipe Máxima', 'gestor'],
  ['/gestao/carteira', 'Carteira da região', 'gestor'],
  ['/gestao/previsao-de-nucleo', 'Previsão de núcleo', 'gestor'],
  ['/gestao/aprovacoes', 'Aprovações', 'gestor'],
  ['/gestao/capacidade', 'Capacidade, horas e despesas por cliente', 'gestor'],
  ['/gestao/satisfacao', 'Satisfação', 'gestor'],
  ['/gestao/distribuir-carteira', 'Distribuir carteira', 'gestor'],
  ['/gestao/relatorio-gerencial', 'Relatório gerencial', 'gestor'],
  ['/diretoria/margem', 'Margem por cliente', 'diretoria'],
  ['/diretoria/custo-de-ia', 'Custo de IA', 'diretoria'],
] as const;

function abrir(papel: 'gestor' | 'diretoria', caminho: string) {
  return abrirComoPapel(papel, caminho, { flags: CENTRAL_COMPLETA });
}

describe('T-300 a T-309 · telas da gestão com dados de exemplo', () => {
  it.each(TELAS)('%s abre com o título "%s" e o selo de exemplo', async (caminho, titulo, papel) => {
    abrir(papel, caminho);
    expect(await screen.findByRole('heading', { level: 1, name: titulo })).toBeTruthy();
    expect(await screen.findByText('Dados de exemplo')).toBeTruthy();
  });

  it('T-300 · o nome do consultor abre a gaveta com a carga', async () => {
    abrir('gestor', '/gestao/equipe');
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir Renata Alves' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Renata Alves' })).toBeTruthy();
    expect(screen.getByText('Visitas da semana')).toBeTruthy();
  });

  it('T-300 · o filtro "Acima da capacidade" deixa só quem passou de 100%', async () => {
    abrir('gestor', '/gestao/equipe');
    await screen.findByRole('button', { name: 'Abrir Diego Furtado' });
    fireEvent.click(screen.getByRole('button', { name: 'Acima da capacidade' }));
    expect(screen.queryByRole('button', { name: 'Abrir Diego Furtado' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Abrir Renata Alves' })).toBeTruthy();
  });

  it('T-301 · cliente em implantação aparece como "Sem base ainda", sem nota inventada', async () => {
    abrir('gestor', '/gestao/carteira');
    expect(await screen.findByText('Sem base ainda')).toBeTruthy();
  });

  it('T-302 · agrupar por consultor troca as linhas da tabela', async () => {
    abrir('gestor', '/gestao/previsao-de-nucleo');
    await screen.findByRole('row', { name: /Mineral Máxima 80/ });
    fireEvent.click(screen.getByRole('button', { name: 'Consultor' }));
    expect(screen.getByRole('row', { name: /Renata Alves/ })).toBeTruthy();
    expect(screen.queryByRole('row', { name: /Mineral Máxima 80/ })).toBeNull();
  });

  it('T-303 · devolver exige comentário e avisa que nada foi gravado', async () => {
    abrir('gestor', '/gestao/aprovacoes');
    const devolver = await screen.findByRole('button', { name: 'Devolver com comentário' });
    expect(devolver.hasAttribute('disabled')).toBe(true);
    fireEvent.change(screen.getByLabelText('Comentário para o consultor'), { target: { value: 'Revise o garrote.' } });
    expect(devolver.hasAttribute('disabled')).toBe(false);
    fireEvent.click(devolver);
    expect(screen.getByText(/Exemplo: nada foi gravado/)).toBeTruthy();
  });

  it('D-1038 · T-305 · o gestor vê só horas e despesas: sem custo do mês, mensalidade nem margem', async () => {
    abrir('gestor', '/gestao/capacidade');
    await screen.findByRole('table', { name: 'Horas e despesas por cliente' });
    expect(screen.getByRole('columnheader', { name: /Horas visita/ })).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: /Despesas da Máxima/ })).toBeTruthy();
    expect(screen.queryByRole('columnheader', { name: /Custo do mês/ })).toBeNull();
    expect(screen.queryByRole('columnheader', { name: /Mensalidade/ })).toBeNull();
    expect(screen.queryByRole('columnheader', { name: /Margem/ })).toBeNull();
  });

  it('D-1038 · T-305 · a diretoria vê o custo do mês na capacidade', async () => {
    abrir('diretoria', '/gestao/capacidade');
    await screen.findByRole('table', { name: 'Custo por cliente' });
    expect(screen.getByRole('columnheader', { name: /Custo do mês/ })).toBeTruthy();
  });

  it('T-305 · a tela de margem mostra a mensalidade, a margem e o selo "só diretoria"', async () => {
    abrir('diretoria', '/diretoria/margem');
    expect(await screen.findByRole('columnheader', { name: /Mensalidade/ })).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: /Margem/ })).toBeTruthy();
    expect(screen.getByText('Mensalidade e margem: só diretoria')).toBeTruthy();
  });

  it('T-306 · "Notas baixas" deixa só as respostas com nota baixa', async () => {
    abrir('gestor', '/gestao/satisfacao');
    await screen.findByText(/entrega do PAN v2/);
    fireEvent.click(screen.getByRole('button', { name: 'Notas baixas' }));
    const lista = screen.getByRole('list', { name: 'Respostas recentes' });
    expect(within(lista).getAllByRole('listitem')).toHaveLength(1);
  });

  it('T-307 · mover o cliente marcado muda o responsável e mostra o impacto', async () => {
    abrir('gestor', '/gestao/distribuir-carteira');
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Fazenda Santa Clara' }));
    fireEvent.change(screen.getByLabelText('Mover selecionados para'), { target: { value: 'Lúcia Prado' } });
    fireEvent.click(screen.getByRole('button', { name: 'Mover para…' }));
    expect(screen.getByRole('button', { name: 'Salvar 1 mudança' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar 1 mudança' }));
    expect(screen.getByText(/Exemplo: nada foi gravado/)).toBeTruthy();
  });

  it('T-307 · a troca temporária mostra a carga de quem cobre e não grava', async () => {
    abrir('gestor', '/gestao/distribuir-carteira');
    fireEvent.click(await screen.findByRole('button', { name: 'Troca temporária' }));
    expect(await screen.findByText(/Sobrecarga/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Confirmar troca' }).hasAttribute('disabled')).toBe(true);
    fireEvent.change(screen.getByLabelText(/^Fim/), { target: { value: '2026-12-20' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar troca' }));
    expect(screen.getByText(/Exemplo: nada foi gravado/)).toBeTruthy();
  });

  it('T-308 · desmarcar a seção "Equipe" tira a carga da prévia', async () => {
    abrir('gestor', '/gestao/relatorio-gerencial');
    expect(await screen.findByText('Carga da equipe')).toBeTruthy();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Equipe (visitas, entregas, carga)' }));
    expect(screen.queryByText('Carga da equipe')).toBeNull();
    expect(screen.getByRole('checkbox', { name: /Margem por cliente/ }).hasAttribute('disabled')).toBe(true);
  });

  it('T-309 · quem chegou na cota aparece como bloqueado até o dia 1º', async () => {
    abrir('diretoria', '/diretoria/custo-de-ia');
    expect(await screen.findByText('Bloqueado até dia 1º')).toBeTruthy();
  });
});

describe('T-300 e T-301 · equipe e carteira lidas do banco', () => {
  const EQUIPE_DO_BANCO: EquipeDeExemplo = {
    origem: 'banco',
    regiao: 'Centro-Oeste',
    periodo: 'dezembro 2026',
    clientes: 1,
    visitasAtrasadas: 0,
    entregasAlvo: null,
    entregasPercentual: null,
    clientesNoVermelho: null,
    renovacoesEm60Dias: 0,
    cargaMedia: null,
    consultoresAcimaDaCapacidade: null,
    consultores: [
      {
        id: 'renata',
        nome: 'Renata Alves',
        iniciais: 'RA',
        detalhe: '1 cliente · 420 cab',
        visitasFeitas: 2,
        visitasContratadas: null,
        entregasEmDia: null,
        entregasPrevistas: null,
        entregasVencidas: null,
        alertas: null,
        clientesNoVermelho: null,
        horas: null,
        capacidade: null,
        situacao: 'sem_base',
        visitasDaSemana: 1,
        entregasAVencer: null,
      },
    ],
  };
  const CARTEIRA_DO_BANCO: CarteiraDaRegiaoDeExemplo = {
    origem: 'banco',
    regiao: 'Centro-Oeste',
    totalDeClientes: 0,
    notaMedia: null,
    naMeta: 0,
    atencao: 0,
    critico: 0,
    emImplantacao: 0,
    clientes: [],
  };
  const regiao = {
    lerEquipe: () => Promise.resolve(sucesso(EQUIPE_DO_BANCO)),
    lerCarteiraDaRegiao: () => Promise.resolve(sucesso(CARTEIRA_DO_BANCO)),
  };

  it('a equipe real mostra a região do banco, sem selo de exemplo e com "sem base" onde não há registro', async () => {
    abrirComoPapel('gestor', '/gestao/equipe', { flags: CENTRAL_COMPLETA, regiao });
    expect(await screen.findByText('Renata Alves')).toBeTruthy();
    expect(screen.getByText('Gestão · Centro-Oeste · dezembro 2026')).toBeTruthy();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
    expect(screen.getByRole('button', { name: 'Exportar' })).toBeTruthy();
    expect(screen.getAllByText('sem base').length).toBeGreaterThan(0);
  });

  it('a carteira real sem nota calculada mostra "sem base" no lugar da nota média', async () => {
    abrirComoPapel('gestor', '/gestao/carteira', { flags: CENTRAL_COMPLETA, regiao });
    expect(await screen.findByText('Gestão · Centro-Oeste')).toBeTruthy();
    expect(screen.getByText('A nota de saúde ainda não é calculada no banco.')).toBeTruthy();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
  });
});

describe('T-305 e T-306 · telas lidas do banco', () => {
  const CARGA = [{ id: 'renata', nome: 'Renata Alves', horas: 4.5, capacidade: null }];
  const regiao = {
    lerCapacidadeEMargem: () =>
      Promise.resolve(
        sucesso({
          origem: 'banco' as const,
          alcance: 'Centro-Oeste',
          periodo: 'dezembro 2026',
          carga: CARGA,
          clientes: [],
          total: {
            rotulo: 'Centro-Oeste · 0 clientes',
            horasDeVisita: 0,
            horasDeEscritorio: null,
            despesas: null,
            repassado: null,
            custoDoMes: null,
            mensalidade: null,
          },
        }),
      ),
    lerSatisfacao: () =>
      Promise.resolve(
        sucesso({
          origem: 'banco' as const,
          regiao: 'Centro-Oeste',
          trimestre: '4º trimestre 2026',
          nps: null,
          respondentes: 0,
          donos: 2,
          promotores: 0,
          neutros: 0,
          detratores: 0,
          notaDasVisitas: null,
          notasDasVisitas: null,
          notaDasEntregas: null,
          notasDasEntregas: null,
          notasBaixas: 0,
          respostas: [],
          consultores: [],
        }),
      ),
  };

  it('T-305 · sem capacidade-alvo cadastrada a carga aparece como "sem base" e sem selo de exemplo', async () => {
    abrirComoPapel('gestor', '/gestao/capacidade', { flags: CENTRAL_COMPLETA, regiao });
    expect(await screen.findAllByText('Renata Alves')).toBeTruthy();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
    expect(screen.getAllByText('sem base').length).toBeGreaterThan(0);
  });

  it('T-306 · sem respostas no trimestre o NPS fica "sem base"', async () => {
    abrirComoPapel('gestor', '/gestao/satisfacao', { flags: CENTRAL_COMPLETA, regiao });
    expect(await screen.findByText(/4º trimestre 2026/)).toBeTruthy();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
    expect(screen.getAllByText('sem base').length).toBeGreaterThan(0);
  });
});

describe('T-303 · despesas enviadas lidas do banco', () => {
  const APROVACOES_DO_BANCO: AprovacoesDeExemplo = {
    origem: 'banco',
    regiao: 'Centro-Oeste',
    entregas: [],
    despesas: [
      {
        id: 'renata:2026-11',
        consultor: 'Renata Alves',
        mes: 'novembro 2026',
        itens: [
          {
            id: 'd-km',
            consultorId: 'renata',
            consultor: 'Renata Alves',
            mes: 'novembro 2026',
            dia: '24/11',
            item: 'Km do mês',
            categoria: 'Km (odômetro)',
            fazenda: 'Fazenda Boa Vista',
            valor: 1896,
            comprovante: 'odometro',
            motivoSemComprovante: null,
            km: 1580,
            valorPorKm: 1.2,
            origemDoKm: 'estimado',
            fotoUrl: null,
            partes: [],
          },
          {
            id: 'd-refeicao',
            consultorId: 'renata',
            consultor: 'Renata Alves',
            mes: 'novembro 2026',
            dia: '26/11',
            item: 'Refeições em visita',
            categoria: 'Alimentação',
            fazenda: 'Fazenda Boa Vista',
            valor: 146.5,
            comprovante: 'sem_comprovante',
            motivoSemComprovante: 'O restaurante não emitiu nota.',
            km: null,
            valorPorKm: null,
            origemDoKm: null,
            fotoUrl: null,
            partes: [{ cliente: 'Agropecuária Boa Vista', valor: 146.5, repassar: true }],
          },
        ],
      },
    ],
  };
  const regiao = { lerAprovacoes: () => Promise.resolve(sucesso(APROVACOES_DO_BANCO)) };

  async function abrirDespesas() {
    abrirComoPapel('gestor', '/gestao/aprovacoes', { flags: CENTRAL_COMPLETA, regiao });
    fireEvent.click(await screen.findByRole('tab', { name: 'Despesas e km (2)' }));
    await screen.findByRole('heading', { level: 2, name: 'Renata Alves · novembro 2026' });
  }

  it('lista a despesa real com cliente, recibo ou motivo, km e rateio', async () => {
    await abrirDespesas();
    expect(screen.getByText('Refeições em visita · Alimentação')).toBeTruthy();
    expect(screen.getByText('Sem comprovante')).toBeTruthy();
    expect(screen.getByText(/Motivo de não ter comprovante: O restaurante não emitiu nota\./)).toBeTruthy();
    expect(screen.getByText(/≈ 1.580 km × R\$\s?1,20/)).toBeTruthy();
    expect(screen.getByText(/Agropecuária Boa Vista: R\$\s?146,50 · repassado/)).toBeTruthy();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
  });

  it('aprova item a item pelo decidir-despesa', async () => {
    await abrirDespesas();
    const aprovar = screen.getAllByRole('button', { name: 'Aprovar item' })[0];
    if (aprovar === undefined) throw new Error('sem item para decidir');
    fireEvent.click(aprovar);
    expect(await screen.findByText('Gravado.')).toBeTruthy();
    expect(screen.queryByText('Refeições em visita · Alimentação')).not.toBeNull();
    expect(screen.queryByText('Km do mês · Km (odômetro)')).toBeNull();
  });

  it('recusar exige o motivo e mostra que gravou', async () => {
    await abrirDespesas();
    const recusar = screen.getAllByRole('button', { name: 'Recusar item' })[0];
    if (recusar === undefined) throw new Error('sem item para decidir');
    fireEvent.click(recusar);
    const confirmar = await screen.findByRole('button', { name: 'Recusar a despesa' });
    expect(confirmar.hasAttribute('disabled')).toBe(true);
    fireEvent.change(screen.getByLabelText('Motivo para o consultor'), { target: { value: 'Falta a nota.' } });
    fireEvent.click(confirmar);
    expect(await screen.findByText('Gravado.')).toBeTruthy();
  });

  it('o recibo com foto abre pelo link assinado e o item sem foto não ganha link', async () => {
    const [grupo] = APROVACOES_DO_BANCO.despesas;
    const [, refeicao] = grupo?.itens ?? [];
    if (grupo === undefined || refeicao === undefined) throw new Error('sem despesa de exemplo');
    const hotel = {
      ...refeicao,
      id: 'd-hotel',
      item: 'Hotel em Água Boa',
      categoria: 'Hospedagem',
      comprovante: 'recibo' as const,
      motivoSemComprovante: null,
      fotoUrl: 'https://central.test/assinada/hotel.jpg',
    };
    const comRecibo = { ...APROVACOES_DO_BANCO, despesas: [{ ...grupo, itens: [...grupo.itens, hotel] }] };
    abrirComoPapel('gestor', '/gestao/aprovacoes', {
      flags: CENTRAL_COMPLETA,
      regiao: { lerAprovacoes: () => Promise.resolve(sucesso(comRecibo)) },
    });
    fireEvent.click(await screen.findByRole('tab', { name: 'Despesas e km (3)' }));
    const link = await screen.findByRole('link', { name: 'Ver recibo' });
    expect(link.getAttribute('href')).toBe('https://central.test/assinada/hotel.jpg');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(screen.getAllByRole('link', { name: /Ver recibo|Ver foto do odômetro/ })).toHaveLength(1);
  });

  it('sem despesa enviada, a aba mostra o vazio', async () => {
    abrirComoPapel('gestor', '/gestao/aprovacoes', {
      flags: CENTRAL_COMPLETA,
      regiao: { lerAprovacoes: () => Promise.resolve(sucesso({ ...APROVACOES_DO_BANCO, despesas: [] })) },
    });
    fireEvent.click(await screen.findByRole('tab', { name: 'Despesas e km (0)' }));
    expect(await screen.findByRole('heading', { name: 'Nenhuma despesa para aprovar' })).toBeTruthy();
  });
});

describe('D-963 · exportar e gerar relatório mostram Indisponível, sem "nada foi gravado"', () => {
  it.each([
    ['gestor', '/gestao/capacidade', 'Exportar planilha'],
    ['diretoria', '/diretoria/custo-de-ia', 'Editar cotas'],
    ['gestor', '/gestao/previsao-de-nucleo', 'Exportar planilha'],
    ['gestor', '/gestao/satisfacao', 'Exportar'],
    ['gestor', '/gestao/carteira', 'Exportar'],
    ['gestor', '/gestao/equipe', 'Exportar'],
    ['gestor', '/gestao/relatorio-gerencial', 'Gerar PDF'],
  ] as const)('%s · %s · o botão "%s" mostra Indisponível', async (papel, caminho, botao) => {
    abrir(papel, caminho);
    fireEvent.click(await screen.findByRole('button', { name: botao }));
    expect(await screen.findByText('Indisponível')).toBeTruthy();
    expect(screen.queryByText(/Exemplo: nada foi gravado/)).toBeNull();
  });

  it('a planilha do relatório gerencial também mostra Indisponível', async () => {
    abrir('gestor', '/gestao/relatorio-gerencial');
    fireEvent.click(await screen.findByRole('button', { name: 'Exportar planilha (Excel)' }));
    expect(await screen.findByText('Indisponível')).toBeTruthy();
    expect(screen.queryByText(/Exemplo: nada foi gravado/)).toBeNull();
  });
});
