import { criarPastosDaFazendaExemploEmMemoria } from '@central/aplicacao/testes';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  abrirCentral,
  CONSULTOR_DE_TESTE,
  FAZENDA_EXEMPLO,
  NUCLEO_LIGADO,
  SESSAO_DO_CONSULTOR,
} from '../../../app/cenarioDeTeste';

function abrirPasto(pastoId: string, pastagem = criarPastosDaFazendaExemploEmMemoria()) {
  abrirCentral({
    ...SESSAO_DO_CONSULTOR,
    flags: NUCLEO_LIGADO,
    caminho: `/fazendas/fazenda-exemplo/pastos/${pastoId}`,
    carteiras: { [CONSULTOR_DE_TESTE.usuarioId]: [FAZENDA_EXEMPLO] },
    pastagem,
  });
  return pastagem;
}

async function campo(nome: string | RegExp) {
  return screen.findByRole('textbox', { name: nome });
}

function valorDe(elemento: HTMLElement) {
  if (!(elemento instanceof HTMLInputElement)) throw new Error('o campo não é um input');
  return elemento.value;
}

function digitar(elemento: HTMLElement, valor: string) {
  fireEvent.change(elemento, { target: { value: valor } });
}

describe('T-231 · D-048 · D-913 · cadastro e ajuste do pasto com o padrão Máxima ao lado', () => {
  it('mostra o título, a faixa e o resumo do pasto com forrageira, área e lote', async () => {
    abrirPasto('pasto-01');

    expect(await screen.findByRole('heading', { level: 2, name: 'Pasto 01' })).toBeTruthy();
    expect(screen.getByText(/^Acima · [\d.]+% nas águas$/)).toBeTruthy();
    expect(
      screen.getByText(/Braquiarão · 6,0 ha formados · área efetiva 100% = 6,0 ha · lote G-01, 126 cab/),
    ).toBeTruthy();
    expect(
      within(screen.getByRole('navigation', { name: 'Trilha do pasto' })).getByRole('link', { name: 'Pastos' }),
    ).toBeTruthy();
  });

  it('o valor do padrão Máxima fica ao lado do valor do pasto', async () => {
    abrirPasto('pasto-01');

    const producao = await campo('Produção no ano kg MS/ha');
    const linha = producao.closest('div.flex.flex-col');
    expect(linha?.textContent).toContain('11.000');
    expect(valorDe(producao)).toBe('11.000');
    expect(screen.getByText('Padrão Máxima')).toBeTruthy();
  });

  it('o pasto já ajustado mostra "• ajustado" e o motivo registrado', async () => {
    abrirPasto('pasto-17');

    expect(valorDe(await campo('Produção no ano kg MS/ha'))).toBe('9.500');
    expect(screen.getAllByText('• ajustado')).toHaveLength(2);
    expect(valorDe(await campo('Motivo do ajuste: Produção no ano'))).toBe(
      'Pastos do córrego em baixada úmida produzem menos que a tabela',
    );
  });

  it('D-913 · salvar o ajuste sem justificativa mostra o erro no campo do motivo', async () => {
    abrirPasto('pasto-01');

    digitar(await campo('Produção no ano kg MS/ha'), '12.000');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    const motivo = await campo('Motivo do ajuste: Produção no ano');
    await waitFor(() => {
      expect(motivo.getAttribute('aria-invalid')).toBe('true');
    });
    const idDoErro = motivo.getAttribute('aria-describedby') ?? '';
    expect(document.getElementById(idDoErro)?.textContent).toBe(
      'Informe o motivo do ajuste. Sem motivo, o ajuste não é salvo.',
    );
  });

  it('mostra o suporte novo antes de salvar', async () => {
    abrirPasto('pasto-01');
    await screen.findByText(/^Águas = /);

    digitar(await campo('Diferimento para a seca kg MS/ha'), '5.000');

    expect(await screen.findByText('Suporte novo com o ajuste, antes de salvar')).toBeTruthy();
    expect(await screen.findByText(/^Águas = \(11\.000 − 5\.000\) ÷ 150 dias ÷ 5% = 800 kg PV\/ha$/)).toBeTruthy();
  });

  it('depois de salvar com o motivo, a lotação recalcula com a área efetiva nova', async () => {
    abrirPasto('pasto-01');

    digitar(await campo('Área efetiva (AEE)'), '50');
    digitar(await campo('Motivo do ajuste: Produção no ano'), 'Metade do pasto é brejo');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    expect(await screen.findByText('Ajuste salvo · a lotação foi recalculada')).toBeTruthy();
    expect(await screen.findByText(/área efetiva 50% = 3,0 ha/)).toBeTruthy();
  });
});

describe('T-231 · D-917 · D-331 · vedação com início, fim e motivo', () => {
  it('registrar a vedação deixa o pasto "vedado até dd/mm"', async () => {
    const pastagem = abrirPasto('pasto-02');

    fireEvent.change(await screen.findByLabelText('Início'), { target: { value: '2026-12-01' } });
    fireEvent.change(screen.getByLabelText('Fim previsto'), { target: { value: '2027-01-31' } });
    fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: 'reforma' } });
    fireEvent.click(screen.getByRole('button', { name: 'Vedar pasto' }));

    expect(await screen.findByText('Vedação registrada · a lotação foi recalculada')).toBeTruthy();
    expect(await screen.findByText('Vedado até 31/01')).toBeTruthy();
    expect(pastagem.pastagem.vedacoesGuardadas()).toMatchObject([
      { pastoId: 'pasto-02', motivo: 'reforma', vedacao: { inicio: '2026-12-01', fim: '2027-01-31' } },
    ]);
  });

  it('fim antes do início mostra o erro no campo do fim', async () => {
    abrirPasto('pasto-02');

    fireEvent.change(await screen.findByLabelText('Início'), { target: { value: '2027-02-01' } });
    fireEvent.change(screen.getByLabelText('Fim previsto'), { target: { value: '2027-01-31' } });
    fireEvent.click(screen.getByRole('button', { name: 'Vedar pasto' }));

    expect(await screen.findByText('O fim previsto precisa ser no dia do início ou depois.')).toBeTruthy();
    expect(screen.getByLabelText('Fim previsto').getAttribute('aria-invalid')).toBe('true');
  });
});

describe('ENG-059 · estados do pasto', () => {
  it('pasto que não existe diz que não encontrou e oferece voltar', async () => {
    abrirPasto('pasto-99');

    expect(await screen.findByRole('heading', { name: 'Pasto não encontrado' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Voltar aos pastos' }).getAttribute('href')).toBe(
      '/fazendas/fazenda-exemplo/pastos',
    );
  });

  it('erro do servidor explica e deixa tentar de novo', async () => {
    const pastagem = criarPastosDaFazendaExemploEmMemoria();
    pastagem.pastagem.falharAoAcessar({ codigo: 'falha_no_servidor' });
    abrirPasto('pasto-01', pastagem);

    expect(await screen.findByText('Não foi possível abrir o pasto')).toBeTruthy();
  });
});

describe('T-231 · troca de retiro e de área formada', () => {
  it('salvar muda o retiro e a área formada, e a lotação recalcula', async () => {
    const pastagem = abrirPasto('pasto-02');
    await screen.findByRole('heading', { level: 2, name: 'Pasto 02' });

    fireEvent.change(screen.getByRole('combobox', { name: 'Retiro' }), { target: { value: 'retiro-corrego' } });
    digitar(await campo(/Área formada/), '80');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    expect(await screen.findByText('Cadastro salvo · a lotação foi recalculada')).toBeTruthy();
    const pastos = await pastagem.pastagem.lerPastos('fazenda-exemplo');
    expect(pastos.ok && pastos.valor.find((pasto) => pasto.pastoId === 'pasto-02')).toMatchObject({
      retiroId: 'retiro-corrego',
      areaFormada: 80,
    });
  });

  it('área formada zerada mostra o erro no campo e não salva', async () => {
    abrirPasto('pasto-02');
    await screen.findByRole('heading', { level: 2, name: 'Pasto 02' });

    digitar(await campo(/Área formada/), '0');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    expect(await screen.findByText('Informe a área formada em hectares, maior que zero.')).toBeTruthy();
  });
});
