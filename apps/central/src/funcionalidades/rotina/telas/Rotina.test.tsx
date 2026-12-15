import type { SaudeDaFazenda } from '@central/aplicacao';
import type { AcaoDoPlano, AlertaDaFazenda, Contrato, Visita } from '@central/dominio';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  abrirComoPapel,
  CENTRAL_COMPLETA,
  CONSULTOR_DE_TESTE,
  FAZENDA_EXEMPLO,
  SITIO_BOA_VISTA,
  type CenarioDaCentral,
} from '../../../app/cenarioDeTeste';

const VISITA: Visita = {
  id: 'visita-1',
  fazendaId: 'fazenda-exemplo',
  versao: 1,
  consultorId: CONSULTOR_DE_TESTE.usuarioId,
  dia: '2026-12-02',
  hora: '07:30:00',
  objetivo: 'Visita mensal',
  situacao: 'agendada',
  roteiro: [{ item: 'Aguadas', resposta: null, observacao: '' }],
  kmInicial: null,
  kmFinal: null,
  checkinEm: null,
  checkoutEm: null,
  relatorio: '',
  motivo: null,
};

const ALERTA: AlertaDaFazenda = {
  id: 'alerta-1',
  fazendaId: 'fazenda-exemplo',
  versao: 1,
  tipo: 'fazenda_sem_lancamentos',
  gravidade: 'critico',
  titulo: 'Fazenda sem lançamentos',
  detalhe: 'Há 6 dias',
  abertoEm: '2026-12-01T12:00:00Z',
  situacao: 'aberto',
  justificativa: null,
  tratadoPor: null,
  tratadoEm: null,
};

const ACAO: AcaoDoPlano = {
  id: 'acao-1',
  fazendaId: 'fazenda-exemplo',
  versao: 2,
  titulo: 'Reformar cocho',
  detalhe: '',
  area: 'nutricao',
  prioridade: 'alta',
  origem: 'avulsa',
  origemId: null,
  retiroId: null,
  prazo: '2026-12-10',
  responsavelId: 'capataz',
  situacao: 'feita',
  motivo: null,
  feitaPor: 'capataz',
  feitaEm: '2026-12-01T12:00:00Z',
  validadaPor: null,
  validadaEm: null,
  criadaPor: CONSULTOR_DE_TESTE.usuarioId,
};

const CONCLUIDA: Visita = { ...VISITA, id: 'visita-0', dia: '2026-12-01', situacao: 'concluida' };

const CONTRATO: Contrato = {
  id: 'contrato-1',
  clienteId: 'cliente-exemplo',
  versao: 1,
  inicio: '2026-01-15',
  fim: '2027-01-15',
  renovacao: 'manual',
  fazendas: [{ fazendaId: 'fazenda-exemplo', frequencia: 'quinzenal' }],
  mensalidade: 1000,
  situacao: 'vigente',
};

const AREAS_SEM_BASE = {
  nutricao: 'sem_base',
  pastagem: 'sem_base',
  sanidade: 'sem_base',
  rebanho: 'sem_base',
  rotina: 'sem_base',
} as const;

const FAZENDA_PASTO_ALTO = {
  fazendaId: 'fazenda-pasto-alto',
  nome: 'Fazenda Pasto Alto',
  clienteId: 'cliente-pasto-alto',
  clienteNome: 'Pecuária Pasto Alto',
};

function saude({
  fazendaId,
  clienteId,
  nota,
  faixa,
}: {
  readonly fazendaId: string;
  readonly clienteId: string;
  readonly nota: number;
  readonly faixa: SaudeDaFazenda['faixa'];
}): SaudeDaFazenda {
  return { fazendaId, clienteId, situacao: 'calculada', nota, faixa, areas: AREAS_SEM_BASE };
}

function abrir(caminho: string, cenario: CenarioDaCentral = {}) {
  return abrirComoPapel('consultor', caminho, {
    flags: CENTRAL_COMPLETA,
    gestao: { visitas: [VISITA], alertas: [ALERTA], acoes: [ACAO] },
    ...cenario,
  });
}

async function cartaoDosRiscos(): Promise<HTMLElement> {
  const titulo = await screen.findByRole('heading', { name: 'Clientes em risco' });
  const cartao = titulo.closest('section');
  if (cartao === null) throw new Error('O cartão de clientes em risco sumiu.');
  return cartao;
}

function escrever(rotulo: string, valor: string) {
  fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } });
}

describe('T-100 · meu dia', () => {
  it('mostra a visita de hoje, o alerta aberto e a ação que espera validação', async () => {
    abrir('/meu-dia');
    expect(await screen.findByText('Visita mensal')).toBeTruthy();
    expect(screen.getByText('Fazenda sem lançamentos')).toBeTruthy();
    expect(screen.getByText('Reformar cocho')).toBeTruthy();
  });

  it('mostra o cliente em atenção e o crítico com a nota e o selo, e esconde o que está na meta', async () => {
    abrir('/meu-dia', {
      carteiras: {
        [CONSULTOR_DE_TESTE.usuarioId]: [FAZENDA_EXEMPLO, SITIO_BOA_VISTA, FAZENDA_PASTO_ALTO],
      },
      resumoDaCarteira: {
        saudes: [
          saude({ fazendaId: 'fazenda-exemplo', clienteId: 'cliente-exemplo', nota: 55, faixa: 'amarelo' }),
          saude({ fazendaId: 'sitio-boa-vista', clienteId: 'cliente-boa-vista', nota: 20, faixa: 'vermelho' }),
          saude({ fazendaId: 'fazenda-pasto-alto', clienteId: 'cliente-pasto-alto', nota: 90, faixa: 'verde' }),
        ],
        contratos: [
          { clienteId: 'cliente-exemplo', fim: '2027-01-15' },
          { clienteId: 'cliente-boa-vista', fim: '2027-01-20' },
        ],
      },
    });
    const cartao = await cartaoDosRiscos();
    expect(await within(cartao).findByText('Agropecuária Exemplo')).toBeTruthy();
    expect(within(cartao).getByText('55')).toBeTruthy();
    expect(within(cartao).getByText('Atenção')).toBeTruthy();
    expect(within(cartao).getByText('Pecuária Boa Vista')).toBeTruthy();
    expect(within(cartao).getByText('20')).toBeTruthy();
    expect(within(cartao).getByText('Crítico')).toBeTruthy();
    expect(within(cartao).queryByText('Pecuária Pasto Alto')).toBeNull();
  });

  it('sem clientes em risco explica o vazio e não fala mais em "Ainda sem dados"', async () => {
    abrir('/meu-dia');
    const cartao = await cartaoDosRiscos();
    expect(await within(cartao).findByText('Nenhum cliente em risco.')).toBeTruthy();
    expect(screen.queryByText(/Ainda sem dados/)).toBeNull();
  });
});

describe('T-102 · T-104 · agenda e visita', () => {
  it('agenda uma visita e ela aparece na semana', async () => {
    abrir('/agenda');
    expect(await screen.findByRole('heading', { level: 1, name: 'Agenda' })).toBeTruthy();
    expect(screen.queryByText(/avisa visita fora da frequência/)).toBeNull();
    fireEvent.click(await screen.findByRole('button', { name: '+ Nova visita' }));
    await screen.findByRole('option', { name: 'Fazenda Exemplo' });
    escrever('Objetivo', 'Implantação');
    fireEvent.click(screen.getByRole('button', { name: 'Agendar visita' }));
    expect(await screen.findByText('Implantação')).toBeTruthy();
  });

  it('D-973 · cliente sem contrato mostra "contrato não cadastrado" e não cobra frequência', async () => {
    abrir('/agenda');
    const cartao = await screen.findByRole('heading', { name: 'Contratado × realizado no mês' });
    expect(cartao).toBeTruthy();
    expect(await screen.findByText('contrato não cadastrado')).toBeTruthy();
    expect(screen.queryByText(/do contratado/)).toBeNull();
  });

  it('D-180 · D-181 · com contrato quinzenal e uma visita concluída, mostra 1 de 2 abaixo do contratado', async () => {
    abrir('/agenda', {
      gestao: { visitas: [VISITA, CONCLUIDA], alertas: [ALERTA], acoes: [ACAO], contratos: [CONTRATO] },
    });
    expect(await screen.findByText('abaixo do contratado')).toBeTruthy();
    expect(screen.getByText(/1 de 2/)).toBeTruthy();
    expect(screen.queryByText('contrato não cadastrado')).toBeNull();
  });

  it('T-103 · o mapa usa o aviso padrão de Indisponível, sem promessa de data', async () => {
    abrir('/agenda/roteiro');
    const aviso = (await screen.findByText('Indisponível')).closest('section');
    expect(aviso?.getAttribute('role')).toBe('status');
    expect(aviso?.textContent).not.toMatch(/\d{2}\/\d{2}|ainda não existem/);
  });

  it('faz check-in, responde o roteiro e recusa km final menor que o inicial', async () => {
    abrir('/visitas/visita-1');
    await screen.findByRole('heading', { name: 'Chegada' });
    escrever('Km inicial do veículo', '84.212');
    fireEvent.click(screen.getByRole('button', { name: 'Fazer check-in' }));
    const respostas = await screen.findByRole('group', { name: 'Resposta de Aguadas' });
    fireEvent.click(within(respostas).getByRole('button', { name: '✓ Ok' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar roteiro' }));
    expect(await screen.findByText('1 de 1')).toBeTruthy();
    escrever('Km final do veículo', '100');
    fireEvent.click(screen.getByRole('button', { name: 'Fazer check-out' }));
    expect(await screen.findByText('O km final não pode ser menor que o inicial.')).toBeTruthy();
  });

  it('o relatório só abre depois do check-out', async () => {
    abrir('/visitas/visita-1/relatorio');
    expect(await screen.findByText('Ainda não há relatório')).toBeTruthy();
  });

  it('visita que não existe explica em vez de quebrar', async () => {
    abrir('/visitas/outra');
    expect(await screen.findByText('Visita não encontrada')).toBeTruthy();
  });
});

describe('T-106 · D-193 · alertas', () => {
  it('tratar exige justificativa e tira o alerta da lista de abertos', async () => {
    abrir('/alertas');
    fireEvent.click(await screen.findByRole('button', { name: 'Tratar' }));
    const confirmar = screen.getByRole('button', { name: 'Marcar como tratado' });
    expect(confirmar.hasAttribute('disabled')).toBe(true);
    escrever('O que foi feito ou por que não precisa de ação', 'Equipe treinada');
    fireEvent.click(confirmar);
    expect(await screen.findByText('Nenhum alerta aqui')).toBeTruthy();
  });

  it('D-624 · D-1035 · mostra a renovação e a visita fora da frequência com a origem e o limite', async () => {
    const renovacao: AlertaDaFazenda = {
      ...ALERTA,
      id: 'alerta-renovacao',
      tipo: 'renovacao_proxima',
      gravidade: 'atencao',
      titulo: 'Renovação de contrato próxima',
      detalhe: 'Fim do contrato em 31/01/2027; o aviso começa 90 dias antes do fim',
    };
    const frequencia: AlertaDaFazenda = {
      ...ALERTA,
      id: 'alerta-frequencia',
      tipo: 'visita_fora_da_frequencia',
      gravidade: 'atencao',
      titulo: 'Visita fora da frequência contratada',
      detalhe: 'Última visita concluída em 01/11/2026; a frequência mensal pede uma visita a cada 30 dias',
    };
    abrir('/alertas', { gestao: { visitas: [VISITA], alertas: [renovacao, frequencia], acoes: [ACAO] } });
    expect(await screen.findByText('Renovação de contrato próxima')).toBeTruthy();
    expect(screen.getByText('Fim do contrato em 31/01/2027; o aviso começa 90 dias antes do fim')).toBeTruthy();
    expect(screen.getByText('Visita fora da frequência contratada')).toBeTruthy();
    expect(
      screen.getByText('Última visita concluída em 01/11/2026; a frequência mensal pede uma visita a cada 30 dias'),
    ).toBeTruthy();
  });
});

describe('T-107 · D-184 · ações', () => {
  it('o consultor valida a ação que a fazenda marcou como feita', async () => {
    abrir('/acoes');
    fireEvent.click(await screen.findByRole('button', { name: /^Para validar/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Validar' }));
    expect(await screen.findByText('Nenhuma ação aqui')).toBeTruthy();
  });

  it('comentar a ação grava autor e hora e o comentário aparece na lista', async () => {
    abrir('/acoes');
    fireEvent.click(await screen.findByRole('button', { name: /^Para validar/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Comentários' }));
    expect(await screen.findByText('Nenhum comentário ainda.')).toBeTruthy();
    const comentar = screen.getByRole('button', { name: 'Comentar' });
    expect(comentar.hasAttribute('disabled')).toBe(true);
    escrever('Comentário', 'Combinado com o capataz.');
    fireEvent.click(comentar);
    expect(await screen.findByText('Combinado com o capataz.', { selector: 'li p' })).toBeTruthy();
    expect(screen.queryByText('Nenhum comentário ainda.')).toBeNull();
  });
});
