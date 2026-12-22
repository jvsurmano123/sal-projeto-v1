import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { desmontarAparelho, montarAparelho, type AparelhoDeTeste } from '../testes/aparelhoDeTeste.ts';
import { IDS_DO_CAMPO as I } from '../testes/renderizarNoCampo.tsx';
import { renderizarMenu, renderizarPronto, type CenarioDaProntidao } from '../testes/renderizarProntidao.tsx';

const PRONTO = 'Pronto: pode lançar sem sinal';
const AINDA_NAO = 'Ainda não está pronto';
const AVISO =
  'Você pode lançar. Se outra pessoa entrar neste aparelho, seus lançamentos só sobem quando você entrar de novo aqui.';
const DE_ONTEM = '2026-12-02T12:50:00.000Z';
const FALHOU = { tipo: 'falhou', ultimoEnvioEm: null, motivo: 'sem_conexao' } as const;
const ENVIANDO = { tipo: 'enviando', ultimoEnvioEm: null, totalNoInicio: 0 } as const;

afterEach(() => {
  cleanup();
  desmontarAparelho();
  window.localStorage.clear();
});

function secao(nome: string): HTMLElement {
  return screen.getByRole('region', { name: nome });
}

async function resumoDoMenu(cenario: CenarioDaProntidao, texto: string): Promise<HTMLElement> {
  renderizarMenu(cenario);
  const linha = await screen.findByRole('link', { name: /Pronto para o campo/ });
  await waitFor(() => {
    expect(linha.textContent).toBe(`Pronto para o campo${texto}`);
  });
  return linha;
}

describe('G4 · tela e Menu dizem o mesmo nas 5 linhas da 10.4', () => {
  type Caso = {
    readonly caso: string;
    readonly aparelho: Partial<AparelhoDeTeste>;
    readonly cenario: CenarioDaProntidao;
    readonly tela: string;
    readonly itens: number;
    readonly menu: string;
    readonly tom: string | null;
  };
  const CASOS: ReadonlyArray<Caso> = [
    {
      caso: 'lendo',
      aparelho: {},
      cenario: { registro: 'lendo' },
      tela: 'Conferindo este aparelho…',
      itens: 0,
      menu: 'Conferindo…',
      tom: null,
    },
    {
      caso: 'sem faltas',
      aparelho: {},
      cenario: {},
      tela: PRONTO,
      itens: 0,
      menu: 'Pode sair · dados de hoje, 08:50',
      tom: 'text-status-ok',
    },
    {
      caso: 'com aviso',
      aparelho: {},
      cenario: { registro: 'falhou' },
      tela: PRONTO,
      itens: 0,
      menu: 'Pode sair · veja 1 aviso',
      tom: 'text-status-ok',
    },
    {
      caso: '1 falta',
      aparelho: { abreSemSinal: 'nao' },
      cenario: {},
      tela: AINDA_NAO,
      itens: 1,
      menu: 'Ainda não · falta 1 coisa',
      tom: 'text-status-warning',
    },
    {
      caso: '4 faltas',
      aparelho: { abreSemSinal: 'sem_suporte', protegido: 'nao' },
      cenario: { baixadoEm: DE_ONTEM, retiros: [] },
      tela: AINDA_NAO,
      itens: 4,
      menu: 'Ainda não · faltam 4 coisas',
      tom: 'text-status-warning',
    },
  ];

  it.each(CASOS)('$caso', async ({ aparelho, cenario, tela, itens, menu, tom }) => {
    montarAparelho(aparelho);
    renderizarPronto(cenario);
    expect(await screen.findByText(tela)).toBeTruthy();
    expect(screen.queryByText(AVISO) !== null).toBe(menu.includes('aviso'));
    expect(screen.queryAllByRole('listitem')).toHaveLength(itens);
    cleanup();
    const linha = await resumoDoMenu(cenario, menu);
    if (tom === null) expect(linha.innerHTML).not.toMatch(/text-status-/);
    else expect(linha.innerHTML).toContain(tom);
  });
});

describe('10.2 · abrir sem sinal', () => {
  it.each([
    ['nao', 'com_internet', 'A Central ainda não abre sem sinal. Abra de novo agora, com internet.', 1],
    [
      'nao',
      'sem_internet',
      'A Central ainda não abre sem sinal. Quando tiver internet, abra de novo. Não feche agora.',
      0,
    ],
    [
      'sem_suporte',
      'com_internet',
      'Este navegador não garante que a Central abre sem sinal. Com internet, abra a Central no Chrome ou, no iPhone, no Safari.',
      0,
    ],
  ] as const)('G1 · %s %s não diz pronto', async (...caso) => {
    const [abreSemSinal, conexao, texto, botoes] = caso;
    montarAparelho({ abreSemSinal });
    renderizarPronto({ conexao });
    expect(await screen.findByText(AINDA_NAO)).toBeTruthy();
    expect(screen.queryByText(PRONTO)).toBeNull();
    expect(screen.getAllByText(texto)).toHaveLength(2);
    expect(screen.queryAllByRole('button', { name: 'Abrir de novo' })).toHaveLength(botoes);
    expect(screen.queryByRole('link', { name: 'Ver pendências' })).toBeNull();
  });

  it('sem resposta e com lançamentos guardados, pede para enviar antes', async () => {
    montarAparelho({ abreSemSinal: 'sem_suporte' });
    renderizarPronto({ situacoes: ['aguardando_envio'] });
    expect(await screen.findByRole('link', { name: 'Ver pendências' })).toBeTruthy();
    expect(screen.getAllByText(/Antes, envie por aqui o que está guardado\.$/)).toHaveLength(2);
  });

  it('enquanto a Central instala é falta e depois fica pronta sozinha', async () => {
    const { terminarInstalacao } = montarAparelho({ abreSemSinal: 'nao' });
    renderizarPronto();
    expect(await screen.findByText(AINDA_NAO)).toBeTruthy();
    act(terminarInstalacao);
    expect(await screen.findByText(PRONTO)).toBeTruthy();
  });
});

describe('10.3 · aparelho no seu nome', () => {
  const NAO_DEU = 'Não deu para registrar este aparelho no seu nome.';
  it.each([
    ['tentando', 'com_internet', 'Registrando', 'Registrando este aparelho no seu nome…', 0],
    [
      'tentando',
      'sem_internet',
      'Espera internet',
      'Este aparelho ainda não está no seu nome. Abra a Central com internet para registrar.',
      0,
    ],
    ['registrado', 'com_internet', 'Ok', 'Este aparelho está no seu nome.', 0],
    ['registrado', 'sem_internet', 'Ok', 'Este aparelho está no seu nome.', 0],
    ['falhou', 'com_internet', 'Não registrado', `${NAO_DEU} Abra a Central de novo para tentar.`, 1],
    ['falhou', 'sem_internet', 'Não registrado', `${NAO_DEU} Quando tiver internet, abra a Central de novo.`, 0],
    [null, 'com_internet', 'Registrando', 'Registrando este aparelho no seu nome…', 0],
  ] as const)('G2 · G3 · %s %s continua pronto', async (...caso) => {
    const [registro, conexao, selo, texto, botoes] = caso;
    montarAparelho();
    renderizarPronto({ registro, conexao });
    expect(await screen.findByText(PRONTO)).toBeTruthy();
    const nome = within(secao('Aparelho no seu nome'));
    expect(nome.getByText(selo)).toBeTruthy();
    expect(nome.getByText(texto)).toBeTruthy();
    expect(nome.queryAllByRole('button')).toHaveLength(botoes);
    expect(screen.queryByText('Falta')).toBeNull();
  });
});

describe('10.6 · textos e ações da tela', () => {
  it('pronto mostra a hora da fazenda, sem cobrar a tela inicial', async () => {
    montarAparelho();
    renderizarPronto({ situacoes: ['aguardando_envio', 'aguardando_envio', 'aguardando_envio', 'recusado'] });
    expect(await screen.findByText(PRONTO)).toBeTruthy();
    expect(screen.getByText('Baixados em 03/12, às 08:50')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Baixar de novo' })).toBeTruthy();
    expect(screen.getByText('3 para enviar · 1 com problema')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Ver lançamentos guardados' })).toBeTruthy();
    expect(screen.getByText('Opcional. Não impede de lançar.')).toBeTruthy();
    expect(secao('Proteção dos dados').textContent).toContain('Espaço usado: 2 MB de 3,0 GB.');
  });

  it.each([{}, { baixadoEm: '' }, { baixadoEm: DE_ONTEM, conexao: 'sem_internet' }] as const)(
    'G6 · sem palavra técnica em %o',
    async (cenario) => {
      montarAparelho({ abreSemSinal: 'nao', protegido: 'sem_suporte' });
      const { container } = renderizarPronto(cenario);
      await screen.findByText(AINDA_NAO);
      const proibidas = /pacote|sincroniz|offline|\bapp\b/i;
      expect(container.textContent).not.toMatch(proibidas);
      cleanup();
      renderizarMenu(cenario);
      expect((await screen.findByRole('link', { name: /Ainda não/ })).textContent).not.toMatch(proibidas);
    },
  );

  it('falha ao baixar aparece e some quando a pessoa tenta de novo', async () => {
    montarAparelho();
    const sincronizar = vi.fn(() => Promise.resolve());
    const { mudar } = renderizarPronto({ baixadoEm: DE_ONTEM, envio: FALHOU, sincronizar });
    const falha = 'Não deu para baixar. Tente de novo. Os dados de 02/12 continuam aqui.';
    expect(await screen.findByText(falha)).toBeTruthy();
    mudar({ envio: ENVIANDO });
    expect(screen.getByText(falha)).toBeTruthy();
    mudar({ envio: FALHOU });
    fireEvent.click(screen.getByRole('button', { name: 'Baixar dados de hoje' }));
    expect(sincronizar).toHaveBeenCalledOnce();
    expect(screen.queryByText(falha)).toBeNull();
    mudar({ envio: ENVIANDO });
    expect(screen.getByRole('button', { name: 'Baixando…' })).toBeTruthy();
    mudar({ envio: FALHOU });
    expect(screen.getByText(falha)).toBeTruthy();
  });

  it('se só o envio falhou e os dados chegaram, não diz que não baixou', async () => {
    montarAparelho();
    const { mudar } = renderizarPronto({ envio: ENVIANDO });
    expect(await screen.findByText(PRONTO)).toBeTruthy();
    mudar({ envio: FALHOU, baixadoEm: '2026-12-03T13:00:00.000Z' });
    expect(screen.queryByText(/Não deu para baixar/)).toBeNull();
  });

  it('sem internet o botão de baixar explica o que falta', async () => {
    montarAparelho();
    renderizarPronto({ baixadoEm: '', conexao: 'sem_internet' });
    const botao = await screen.findByRole('button', { name: 'Sem sinal: conecte para baixar' });
    expect(botao.hasAttribute('disabled')).toBe(true);
    expect(within(secao('Dados da fazenda')).getByText('Não baixados')).toBeTruthy();
  });

  it('R5 · escolher o retiro ali mesmo resolve a falta e leva o foco ao título', async () => {
    montarAparelho();
    renderizarPronto({ retiros: [I.retiroNorte, I.retiroSul] });
    fireEvent.click(await screen.findByRole('button', { name: 'Escolher retiro' }));
    const [opcao] = screen.getAllByRole('radio');
    if (opcao === undefined) throw new Error('nenhum retiro na lista');
    opcao.focus();
    fireEvent.click(opcao);
    expect(await screen.findByText(PRONTO)).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
  });

  it('sem retiro liberado diz com quem falar', async () => {
    montarAparelho();
    renderizarPronto({ retiros: [] });
    expect(
      await screen.findByText('Nenhum retiro liberado para você. Fale com quem cuida do seu acesso.'),
    ).toBeTruthy();
  });

  it('proteção recusada pelo celular explica o que fazer; aceita, fica pronto', async () => {
    montarAparelho({ protegido: 'nao', aceitaProteger: 'nao' });
    renderizarPronto();
    fireEvent.click(await screen.findByRole('button', { name: 'Proteger os dados' }));
    expect(
      await screen.findByText(
        'O celular não aceitou proteger agora. Coloque a Central na tela inicial e tente de novo.',
      ),
    ).toBeTruthy();
    cleanup();
    montarAparelho({ protegido: 'nao' });
    renderizarPronto();
    fireEvent.click(await screen.findByRole('button', { name: 'Proteger os dados' }));
    expect(await screen.findByText(PRONTO)).toBeTruthy();
  });
});
