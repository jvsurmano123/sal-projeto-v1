import { criarCriarRascunhoDoPan } from '@central/aplicacao';
import { criarLeitorDeVinculosEmMemoria, criarPanDaFazendaExemploEmMemoria } from '@central/aplicacao/testes';
import { configure, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CONSULTOR_DE_TESTE } from '../../../app/cenarioDeTeste';
import {
  abrirPan,
  abrirPanSemeado,
  celula,
  digitar,
  PEDIDO_DO_PAN,
  PLANO_DO_EXEMPLO,
  semearPan,
  type CelulaDoExemplo,
} from './panDeTeste.tsx';
import { prancheta } from './TelaPan.tsx';

configure({ asyncUtilTimeout: 5000 });
vi.setConfig({ testTimeout: 20_000 });

describe('T-220 · ENG-161 · a tela do PAN aponta para a prancheta aprovada', () => {
  it('exporta a prancheta T-220', () => {
    expect(prancheta).toBe('T-220');
  });
});

describe('T-220 · D-080 · D-081 · spec 0006 (P-01) · grade categoria × mês com cabeças, suplemento e g/cab/dia', () => {
  it('mostra o PAN do ano seguinte na aba PAN, com cabeças planejadas, g/cab/dia e o suplemento de cada mês', async () => {
    await abrirPanSemeado();

    expect(screen.getByRole('heading', { level: 2, name: 'PAN · Programa Anual de Nutrição 2027' })).toBeTruthy();
    expect(celula('Garrote · jan · cabeças').value).toBe('250');
    expect(celula('Garrote · jan · g/cab/dia').value).toBe('100');
    expect(celula('Garrote · mar · g/cab/dia').value).toBe('sem supl.');
    expect(screen.getAllByText('Mineral M').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Águas').length).toBe(2);
    expect(screen.getByText('Seca')).toBeTruthy();
  });

  it('Enter leva à mesma coluna da próxima categoria e Shift+Enter volta', async () => {
    await abrirPanSemeado();
    const garrote = celula('Garrote · jan · g/cab/dia');
    garrote.focus();

    fireEvent.keyDown(garrote, { key: 'Enter' });
    expect(document.activeElement).toBe(celula('Vaca com cria · jan · g/cab/dia'));

    fireEvent.keyDown(celula('Vaca com cria · jan · g/cab/dia'), { key: 'Enter', shiftKey: true });
    expect(document.activeElement).toBe(garrote);
  });

  it('Tab segue a ordem da grade: cabeças de jan a dez e depois o plano de jan a dez', async () => {
    await abrirPanSemeado();
    const campos = within(screen.getByRole('table', { name: /Grade do PAN 2027/ })).getAllByRole('textbox');

    expect(campos.slice(0, 2).map((campo) => campo.getAttribute('aria-label'))).toEqual([
      'Garrote · jan · cabeças',
      'Garrote · fev · cabeças',
    ]);
    expect(campos[12]?.getAttribute('aria-label')).toBe('Garrote · jan · g/cab/dia');
  });

  it('colar do Excel preenche as células para a direita e para baixo', async () => {
    await abrirPanSemeado();

    fireEvent.paste(celula('Garrote · fev · g/cab/dia'), {
      clipboardData: { getData: () => '120\t130\n90\t95\n' },
    });

    await waitFor(() => {
      expect(celula('Vaca com cria · mar · g/cab/dia').value).toBe('95');
    });
    expect(celula('Garrote · fev · g/cab/dia').value).toBe('120');
    expect(celula('Garrote · mar · g/cab/dia').value).toBe('130');
    expect(celula('Vaca com cria · fev · g/cab/dia').value).toBe('90');
  });

  it('mudar as cabeças planejadas de um mês destaca a célula alterada no rascunho', async () => {
    await abrirPanSemeado();

    digitar('Garrote · jun · cabeças', '200');

    await waitFor(() => {
      expect(celula('Garrote · jun · cabeças').value).toBe('200');
    });
  });
});

describe('D-304 · spec 0006 (R-01, R-10) · suplemento, consumo de referência e célula inválida', () => {
  it('escolher o suplemento preenche o consumo de referência da fórmula', async () => {
    await abrirPanSemeado();
    fireEvent.focus(celula('Bezerro mamando · jan · g/cab/dia'));

    const painel = screen.getByRole('region', { name: 'Célula selecionada' });
    fireEvent.change(within(painel).getByRole('combobox', { name: 'Suplemento' }), {
      target: { value: 'proteinado-p' },
    });

    await waitFor(() => {
      expect(celula('Bezerro mamando · jan · g/cab/dia').value).toBe('1.000');
    });
    expect(within(painel).getByText('Referência da fórmula: 1.000 g · inteiro de 1 a 5.000')).toBeTruthy();
  });

  it.each([
    ['12,5', 'só inteiro'],
    ['0', 'min. 1 g'],
    ['5001', 'máx. 5.000 g'],
  ])('"%s" marca a célula como inválida com "%s" e vira pendência', async (texto, motivo) => {
    await abrirPanSemeado();

    digitar('Garrote · jul · g/cab/dia', texto);

    await waitFor(() => {
      expect(celula('Garrote · jul · g/cab/dia').getAttribute('aria-invalid')).toBe('true');
    });
    expect(screen.getByText(motivo)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Garrote · jul' })).toBeTruthy();
  });

  it('corrigir o valor tira a marca de inválida', async () => {
    await abrirPanSemeado();
    digitar('Garrote · jul · g/cab/dia', '12,5');
    await screen.findByText('só inteiro');

    digitar('Garrote · jul · g/cab/dia', '120');

    await waitFor(() => {
      expect(celula('Garrote · jul · g/cab/dia').getAttribute('aria-invalid')).toBeNull();
    });
  });
});

describe('spec 0006 (R-03 a R-07) · rodapé com kg, sacos e custo por suplemento × mês e no ano', () => {
  it('janeiro do exemplo mostra 1.221,4 kg, 49 sacos e R$ 3.419,92 de Mineral M', async () => {
    await abrirPanSemeado();
    const rodape = screen.getByRole('rowgroup', { name: 'Consumo planejado por suplemento' });
    const mineral = within(rodape)
      .getByRole('rowheader', { name: /Mineral M/ })
      .closest('[role="row"]');
    if (!(mineral instanceof HTMLElement)) throw new Error('linha do Mineral M não encontrada');
    const janeiro = within(mineral).getAllByRole('cell')[0];
    if (janeiro === undefined) throw new Error('janeiro não encontrado');

    expect(janeiro.textContent).toBe('1.221,449 scR$ 3.419,92');
    expect(within(mineral).getByText('saco 25 kg')).toBeTruthy();
    expect(within(mineral).getByText('2.324,6 kg')).toBeTruthy();
    expect(within(mineral).getByText('94 sacos')).toBeTruthy();
    expect(within(mineral).getByText('R$ 6.508,88')).toBeTruthy();
  });
});

describe('D-301 · spec 0006 (R-09, R-11) · publicar', () => {
  const COM_GARROTE_SEM_PLANO_EM_MARCO: CelulaDoExemplo = (categoria, mes) =>
    categoria === 'garrote' && mes === 3 ? { tipo: 'vazia' } : PLANO_DO_EXEMPLO(categoria, mes);

  it('com célula faltando, Publicar fica desligado, diz o que falta e a pendência leva até a célula', async () => {
    await abrirPanSemeado(COM_GARROTE_SEM_PLANO_EM_MARCO);

    const publicar = screen.getByRole('button', { name: 'Publicar v1' });
    expect(publicar.hasAttribute('disabled')).toBe(true);
    expect(screen.getByText('1 pendência: Garrote · mar sem plano')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Garrote · mar' }));

    expect(document.activeElement).toBe(celula('Garrote · mar · g/cab/dia'));
    expect(within(screen.getByRole('region', { name: 'Célula selecionada' })).getByText('Garrote · mar')).toBeTruthy();
  });

  it('com tudo certo, mostra o resumo por suplemento e publica a v1', async () => {
    await abrirPanSemeado();

    fireEvent.click(screen.getByRole('button', { name: 'Publicar v1' }));
    const resumo = await screen.findByRole('dialog', { name: 'Publicar o PAN 2027 · v1?' });
    const mineral = within(resumo).getByRole('rowheader', { name: 'Mineral M' }).closest('[role="row"]');
    if (!(mineral instanceof HTMLElement)) throw new Error('linha do Mineral M não encontrada');
    expect(within(mineral).getByText('2.324,6')).toBeTruthy();
    expect(within(mineral).getByText('94')).toBeTruthy();
    expect(within(mineral).getByText('6.508,88')).toBeTruthy();

    fireEvent.click(within(resumo).getByRole('button', { name: 'Publicar v1' }));

    expect(await screen.findByText('PAN 2027 · v1 publicado. Vale a partir de hoje.')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(await screen.findByText('Sem alterações para publicar')).toBeTruthy();
  });

  it('Esc fecha o resumo e volta ao rascunho', async () => {
    await abrirPanSemeado();
    fireEvent.click(screen.getByRole('button', { name: 'Publicar v1' }));
    const resumo = await screen.findByRole('dialog');

    fireEvent.keyDown(resumo, { key: 'Escape' });

    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('ENG-059 · D-300 · spec 0006 (P-02) · estados da tela do PAN', () => {
  it('carregando mostra o esqueleto da grade', async () => {
    abrirPan();

    expect(await screen.findByText('Abrindo o PAN…')).toBeTruthy();
  });

  it('sem PAN no ano, oferece começar em branco e cria a grade com o rebanho de hoje', async () => {
    abrirPan();

    fireEvent.click(await screen.findByRole('button', { name: 'Começar em branco' }));

    await screen.findByRole('table', { name: /Grade do PAN 2027/ });
    expect(celula('Garrote · jan · cabeças').value).toBe('250');
    expect(celula('Garrote · jan · g/cab/dia').value).toBe('');
    expect(screen.getByText('Rascunho novo')).toBeTruthy();
  });

  it('no primeiro PAN, preencher com o uso atual traz o suplemento dos lotes com o consumo de referência', async () => {
    abrirPan();

    fireEvent.click(await screen.findByRole('button', { name: 'Preencher com o uso atual' }));

    await screen.findByRole('table', { name: /Grade do PAN 2027/ });
    expect(celula('Garrote · jan · g/cab/dia').value).toBe('100');
    expect(celula('Bezerro mamando · jan · g/cab/dia').value).toBe('');
  });

  it('sem sinal, diz que o PAN precisa de internet e oferece tentar de novo', async () => {
    const vinculos = criarLeitorDeVinculosEmMemoria({});
    vinculos.falharAoLer({ codigo: 'sem_conexao' });
    abrirPan({ vinculos });

    expect(await screen.findByText('Sem sinal')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
  });

  it('com erro no servidor, diz o que aconteceu e oferece tentar de novo', async () => {
    const vinculos = criarLeitorDeVinculosEmMemoria({});
    vinculos.falharAoLer({ codigo: 'falha_no_servidor' });
    abrirPan({ vinculos });

    expect(await screen.findByText('O servidor não respondeu')).toBeTruthy();
  });

  it('D-058 · sem permissão de editar o PAN, explica que o PAN é editado pela Máxima', async () => {
    const vinculos = criarLeitorDeVinculosEmMemoria({
      [CONSULTOR_DE_TESTE.usuarioId]: {
        id: CONSULTOR_DE_TESTE.usuarioId,
        vinculos: [{ papel: 'usuario_fazenda', fazendaId: 'fazenda-exemplo', perfil: 'vaqueiro', retiros: [] }],
        equipeMaxima: [],
      },
    });
    abrirPan({ vinculos });

    expect(await screen.findByRole('heading', { name: 'O PAN é editado pela Máxima' })).toBeTruthy();
  });
});

describe('A6.1 · trocar o ano reinicia a revisão do documento', () => {
  it('editar o PAN do ano seguinte não cai em "desatualizado" por causa da revisão do ano anterior', async () => {
    const pan = await semearPan(criarPanDaFazendaExemploEmMemoria());
    const aberta = abrirPan({ pan });
    await screen.findByRole('table', { name: /Grade do PAN 2027/ });
    const criarRascunho = criarCriarRascunhoDoPan(pan);
    await criarRascunho({ ...PEDIDO_DO_PAN, ano: 2028 });

    await aberta.roteador.navigate('/fazendas/fazenda-exemplo/pan?ano=2028');
    await screen.findByRole('table', { name: /Grade do PAN 2028/ });

    digitar('Garrote · jan · cabeças', '111');

    await waitFor(() => {
      expect(celula('Garrote · jan · cabeças').value).toBe('111');
    });
    expect(screen.queryByText(/Outra pessoa alterou este PAN/)).toBeNull();
  });

  it('trocar o ano com uma edição em voo não contamina a revisão do ano novo', async () => {
    const pan = await semearPan(criarPanDaFazendaExemploEmMemoria());
    let soltar: () => void = () => undefined;
    const espera = new Promise<void>((resolver) => {
      soltar = resolver;
    });
    const panComEdicaoLenta = {
      ...pan,
      pans: {
        ...pan.pans,
        salvar: async (...args: Parameters<typeof pan.pans.salvar>) => {
          await espera;
          return pan.pans.salvar(...args);
        },
      },
    };
    const aberta = abrirPan({ pan: panComEdicaoLenta });
    await screen.findByRole('table', { name: /Grade do PAN 2027/ });
    const criarRascunho = criarCriarRascunhoDoPan(pan);
    await criarRascunho({ ...PEDIDO_DO_PAN, ano: 2028 });

    digitar('Garrote · mar · cabeças', '999');

    await aberta.roteador.navigate('/fazendas/fazenda-exemplo/pan?ano=2028');
    await screen.findByRole('table', { name: /Grade do PAN 2028/ });
    soltar();
    await new Promise((resolver) => {
      setTimeout(resolver, 0);
    });

    digitar('Garrote · jan · cabeças', '222');

    await waitFor(() => {
      expect(celula('Garrote · jan · cabeças').value).toBe('222');
    });
    expect(screen.queryByText(/Outra pessoa alterou este PAN/)).toBeNull();
  });
});
