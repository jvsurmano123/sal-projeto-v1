import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DetalhesDoConvite } from '@central/aplicacao';
import { falha, sucesso, type PapelNaEquipeMaxima } from '@central/dominio';
import { abrirComoPapel, AGORA_DE_TESTE, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';
import type { PessoasDaEquipeMaximaDeExemplo } from '../tipos.ts';

const CO = 'centro-oeste';
const NORTE = 'norte';
const DIA = 24 * 60 * 60 * 1000;

function convite(
  id: string,
  parte: Partial<DetalhesDoConvite> & { readonly papel?: PapelNaEquipeMaxima; readonly regiaoId?: string | null },
): [string, DetalhesDoConvite] {
  const { papel = 'consultor', regiaoId = CO, ...resto } = parte;
  return [
    `token-${id}`,
    {
      id,
      versao: 1,
      nome: `Convidado ${id}`,
      email: `${id}@exemplo.test`,
      alvo: { tipo: 'maxima', papel, regiaoId },
      criadoPor: 'diretora',
      expiraEm: new Date(AGORA_DE_TESTE + 7 * DIA).toISOString(),
      situacao: 'pendente',
      quemConvidou: 'Diretoria',
      lugar: 'Equipe Máxima',
      nomesDosRetiros: [],
      ...resto,
    },
  ];
}

const CONVITES = [
  convite('pendente', { nome: 'Paula Pendente' }),
  convite('aceito', { nome: 'Alice Aceita', situacao: 'aceito' }),
  convite('vencido', { nome: 'Vitor Vencido', expiraEm: new Date(AGORA_DE_TESTE - DIA).toISOString() }),
  convite('cancelado', { nome: 'Carla Cancelada', situacao: 'revogado' }),
  convite('norte', { nome: 'Nina do Norte', regiaoId: NORTE }),
];

function equipe(parte: Partial<PessoasDaEquipeMaximaDeExemplo> = {}): PessoasDaEquipeMaximaDeExemplo {
  return {
    origem: 'banco',
    regiao: 'Centro-Oeste',
    eu: 'diretora',
    alcance: 'diretoria',
    regioesQueGerencio: [],
    regioes: [
      { id: CO, nome: 'Centro-Oeste' },
      { id: NORTE, nome: 'Norte' },
    ],
    pessoas: [],
    ...parte,
  };
}

const GESTOR = equipe({ alcance: 'gestor', eu: 'marcos', regioesQueGerencio: [CO] });

function abrirEquipe(papel: 'gestor' | 'diretoria', equipeLida: PessoasDaEquipeMaximaDeExemplo) {
  const lerPessoasDaEquipeMaxima = vi.fn(() => Promise.resolve(sucesso(equipeLida)));
  const gerirRegiao = vi.fn(() => Promise.resolve(sucesso(null)));
  const central = abrirComoPapel(papel, '/gestao/pessoas', {
    flags: CENTRAL_COMPLETA,
    regiao: { lerPessoasDaEquipeMaxima },
    canalDaGestao: { gerirRegiao },
    acesso: { convites: CONVITES },
  });
  const convites = central.casosDeUso.acesso.convites;
  return {
    gerirRegiao,
    lerPessoasDaEquipeMaxima,
    criar: vi.spyOn(convites, 'criar'),
    revogar: vi.spyOn(convites, 'revogar'),
  };
}

function linhaDe(nome: string) {
  const tabela = screen.getByRole('table', { name: 'Convites da equipe' });
  const celula = within(tabela).getByText(nome);
  const linha = celula.closest('tr');
  if (linha === null) throw new Error(`linha de ${nome} não encontrada`);
  return within(linha);
}

async function preencherConvite(nome: string, email: string) {
  fireEvent.click(await screen.findByRole('button', { name: 'Convidar' }));
  const gaveta = await screen.findByRole('dialog', { name: 'Convidar para a equipe' });
  fireEvent.change(within(gaveta).getByLabelText('Nome'), { target: { value: nome } });
  fireEvent.change(within(gaveta).getByLabelText('E-mail'), { target: { value: email } });
  return within(gaveta);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('T-310 · convites da equipe Máxima', () => {
  it('lista os convites com a situação: pendente com o vencimento, aceito, vencido e cancelado', async () => {
    abrirEquipe('diretoria', equipe());
    await screen.findByText('Paula Pendente');
    expect(linhaDe('Paula Pendente').getByText('Pendente')).toBeTruthy();
    expect(linhaDe('Paula Pendente').getByText('vence em 7 dias')).toBeTruthy();
    expect(linhaDe('Alice Aceita').getByText('Aceito')).toBeTruthy();
    expect(linhaDe('Vitor Vencido').getByText('Vencido')).toBeTruthy();
    expect(linhaDe('Carla Cancelada').getByText('Cancelado')).toBeTruthy();
    expect(linhaDe('Alice Aceita').queryByRole('button')).toBeNull();
  });

  it('a diretoria convida qualquer um dos cinco papéis e o link aparece para copiar', async () => {
    const { criar } = abrirEquipe('diretoria', equipe());
    const escrita = vi.fn(() => Promise.resolve());
    Object.assign(navigator, { clipboard: { writeText: escrita } });
    const gaveta = await preencherConvite('Sofia Suporte', 'sofia@exemplo.test');
    const papeis = within(gaveta.getByLabelText('Papel'))
      .getAllByRole('option')
      .map((opcao) => opcao.textContent);
    expect(papeis).toEqual(['Consultor', 'Gestor', 'Diretoria', 'Diretoria técnica', 'Suporte']);
    fireEvent.change(gaveta.getByLabelText('Papel'), { target: { value: 'suporte' } });
    expect(gaveta.queryByLabelText('Região')).toBeNull();
    fireEvent.click(gaveta.getByRole('button', { name: 'Convidar' }));
    await waitFor(() => {
      expect(criar).toHaveBeenCalledWith(
        expect.objectContaining({
          nome: 'Sofia Suporte',
          email: 'sofia@exemplo.test',
          alvo: { tipo: 'maxima', papel: 'suporte', regiaoId: null },
        }),
      );
    });
    expect(await screen.findByText(/Convite de Sofia Suporte criado/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Copiar link' }));
    await waitFor(() => {
      expect(escrita).toHaveBeenCalledWith(expect.stringMatching(/\/convite\/token-/));
    });
    expect(await screen.findByRole('button', { name: 'Link copiado' })).toBeTruthy();
  });

  it('reenviar cancela o convite pendente e cria outro com os mesmos dados', async () => {
    const { criar, revogar } = abrirEquipe('diretoria', equipe());
    await screen.findByText('Paula Pendente');
    fireEvent.click(linhaDe('Paula Pendente').getByRole('button', { name: 'Reenviar o convite de Paula Pendente' }));
    await waitFor(() => {
      expect(revogar).toHaveBeenCalledWith({ id: 'pendente', versao: 1 });
    });
    await waitFor(() => {
      expect(criar).toHaveBeenCalledWith(
        expect.objectContaining({
          nome: 'Paula Pendente',
          email: 'pendente@exemplo.test',
          alvo: { tipo: 'maxima', papel: 'consultor', regiaoId: CO },
        }),
      );
    });
    expect(await screen.findByText(/Convite de Paula Pendente reenviado/)).toBeTruthy();
  });

  it('reenviar sem sinal não cancela o convite antigo, que continua valendo', async () => {
    const { criar, revogar } = abrirEquipe('diretoria', equipe());
    criar.mockResolvedValueOnce(falha({ codigo: 'sem_conexao' }));
    await screen.findByText('Paula Pendente');
    fireEvent.click(linhaDe('Paula Pendente').getByRole('button', { name: 'Reenviar o convite de Paula Pendente' }));
    expect(await screen.findByText('Sem sinal: convidar precisa de internet. Nada foi enviado.')).toBeTruthy();
    expect(revogar).not.toHaveBeenCalled();
  });

  it('reenviar um convite vencido cria outro sem precisar cancelar', async () => {
    const { criar, revogar } = abrirEquipe('diretoria', equipe());
    await screen.findByText('Vitor Vencido');
    expect(linhaDe('Vitor Vencido').queryByRole('button', { name: /Cancelar/ })).toBeNull();
    fireEvent.click(linhaDe('Vitor Vencido').getByRole('button', { name: 'Reenviar o convite de Vitor Vencido' }));
    await waitFor(() => {
      expect(criar).toHaveBeenCalledWith(expect.objectContaining({ email: 'vencido@exemplo.test' }));
    });
    expect(revogar).not.toHaveBeenCalled();
  });

  it('cancelar revoga o convite pendente e avisa que o link não abre mais', async () => {
    const { revogar } = abrirEquipe('diretoria', equipe());
    await screen.findByText('Paula Pendente');
    fireEvent.click(linhaDe('Paula Pendente').getByRole('button', { name: 'Cancelar o convite de Paula Pendente' }));
    await waitFor(() => {
      expect(revogar).toHaveBeenCalledWith({ id: 'pendente', versao: 1 });
    });
    expect(await screen.findByText('Convite de Paula Pendente cancelado. O link antigo não abre mais.')).toBeTruthy();
  });

  it('o gestor convida só consultor e só na própria região, e não age em convite de outra região', async () => {
    const { criar } = abrirEquipe('gestor', GESTOR);
    await screen.findByText('Nina do Norte');
    expect(linhaDe('Nina do Norte').queryByRole('button')).toBeNull();
    const gaveta = await preencherConvite('Caio Consultor', 'caio@exemplo.test');
    const papeis = within(gaveta.getByLabelText('Papel'))
      .getAllByRole('option')
      .map((opcao) => opcao.textContent);
    expect(papeis).toEqual(['Consultor']);
    const regioes = within(gaveta.getByLabelText('Região'))
      .getAllByRole('option')
      .map((opcao) => opcao.textContent);
    expect(regioes).toEqual(['Centro-Oeste']);
    fireEvent.click(gaveta.getByRole('button', { name: 'Convidar' }));
    await waitFor(() => {
      expect(criar).toHaveBeenCalledWith(
        expect.objectContaining({ alvo: { tipo: 'maxima', papel: 'consultor', regiaoId: CO } }),
      );
    });
  });

  it('o gestor sem região não convida', async () => {
    abrirEquipe('gestor', equipe({ alcance: 'leitura', eu: 'marcos', regioesQueGerencio: [] }));
    expect(await screen.findByText('Só a diretoria e o gestor com região convidam.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Convidar' })).toBeNull();
  });

  it('e-mail que já tem acesso é recusado na hora com uma frase só, sem fechar a gaveta', async () => {
    const { criar } = abrirEquipe('diretoria', equipe());
    const texto = 'Este e-mail já tem acesso à Central. Fale com a diretoria.';
    criar.mockResolvedValueOnce(falha({ codigo: 'email_indisponivel' }));
    const gaveta = await preencherConvite('Rita Repetida', 'rita@exemplo.test');
    fireEvent.click(gaveta.getByRole('button', { name: 'Convidar' }));
    expect(await gaveta.findByRole('alert')).toHaveProperty('textContent', texto);
    expect(screen.getByRole('dialog', { name: 'Convidar para a equipe' })).toBeTruthy();
  });
});

describe('T-310 · lista longa de convites', () => {
  it('com mais de 200 convites, avisa que a lista mostra só os 200 mais recentes', async () => {
    const muitos = Array.from({ length: 201 }, (_, indice) => convite(`c${String(indice)}`, {}));
    abrirComoPapel('diretoria', '/gestao/pessoas', {
      flags: CENTRAL_COMPLETA,
      regiao: { lerPessoasDaEquipeMaxima: () => Promise.resolve(sucesso(equipe())) },
      acesso: { convites: muitos },
    });
    expect(await screen.findByText(/Há mais de 200 convites/)).toBeTruthy();
    expect(screen.getByText('200 convites')).toBeTruthy();
  });

  it('com até 200 convites, não há aviso', async () => {
    abrirEquipe('diretoria', equipe());
    await screen.findByText('Paula Pendente');
    expect(screen.queryByText(/Há mais de 200 convites/)).toBeNull();
  });
});

describe('T-310 · regiões da equipe Máxima', () => {
  it('a diretoria cria e renomeia região, e a lista é relida', async () => {
    const { gerirRegiao, lerPessoasDaEquipeMaxima } = abrirEquipe('diretoria', equipe());
    const secao = within(await screen.findByRole('region', { name: 'Regiões da equipe' }));
    fireEvent.change(secao.getByLabelText('Nova região'), { target: { value: ' Sudeste ' } });
    fireEvent.click(secao.getByRole('button', { name: 'Criar região' }));
    await waitFor(() => {
      expect(gerirRegiao).toHaveBeenCalledWith(
        expect.objectContaining({ comando: { tipo: 'criar', nome: 'Sudeste' } }),
      );
    });
    fireEvent.change(secao.getByLabelText('Nome da região Norte'), { target: { value: 'Norte e Nordeste' } });
    const renomearNorte = secao.getAllByRole('button', { name: 'Renomear' })[1];
    if (renomearNorte === undefined) throw new Error('botão de renomear o Norte não encontrado');
    fireEvent.click(renomearNorte);
    await waitFor(() => {
      expect(gerirRegiao).toHaveBeenCalledWith(
        expect.objectContaining({ id: NORTE, comando: { tipo: 'renomear', nome: 'Norte e Nordeste' } }),
      );
    });
    await waitFor(() => {
      expect(lerPessoasDaEquipeMaxima.mock.calls.length).toBeGreaterThanOrEqual(3);
    });
  });

  it('o gestor não vê a gestão de regiões', async () => {
    abrirEquipe('gestor', GESTOR);
    await screen.findByText('Nina do Norte');
    expect(screen.queryByRole('region', { name: 'Regiões da equipe' })).toBeNull();
  });
});
