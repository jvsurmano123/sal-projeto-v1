import type { Contrato, UsuarioParaAutorizar } from '@central/dominio';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';

const CONTRATO: Contrato = {
  id: 'contrato-1',
  clienteId: 'cliente-exemplo',
  versao: 1,
  inicio: '2026-01-15',
  fim: '2027-01-14',
  renovacao: 'manual',
  fazendas: [{ fazendaId: 'fazenda-exemplo', frequencia: 'mensal' }],
  mensalidade: 9800,
  situacao: 'vigente',
};

const GESTOR: UsuarioParaAutorizar = {
  id: 'gestor',
  equipeMaxima: ['gestor'],
  vinculos: [{ papel: 'gestor_regiao', fazendaId: 'fazenda-exemplo' }],
};

const DIRETORA: UsuarioParaAutorizar = {
  id: 'diretora',
  equipeMaxima: ['diretoria'],
  vinculos: [{ papel: 'diretoria', fazendaId: 'fazenda-exemplo' }],
};

function abrirContratos(papel: 'gestor' | 'diretoria' = 'gestor') {
  abrirComoPapel(papel, '/gestao/contratos', {
    flags: CENTRAL_COMPLETA,
    gestao: { autor: papel === 'gestor' ? GESTOR : DIRETORA, contratos: [CONTRATO] },
  });
}

async function abrirDetalhe(secao = 'Histórico do valor') {
  fireEvent.click(await screen.findByRole('button', { name: /Vence em 43 dias/ }));
  return screen.findByRole('region', { name: secao });
}

describe('T-304 · D-624 · D-1035 · prazo de renovação vindo do padrão de alertas', () => {
  it('o selo e o filtro usam os dias do padrão publicado', async () => {
    abrirComoPapel('gestor', '/gestao/contratos', {
      flags: CENTRAL_COMPLETA,
      gestao: { autor: GESTOR, contratos: [CONTRATO], diasDoAvisoDeRenovacao: 60 },
    });
    expect(await screen.findByRole('button', { name: /Vencem em 60 dias/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Vencem em 60 dias/ }));
    expect(await screen.findByRole('button', { name: /Vence em 43 dias/ })).toBeTruthy();
  });

  it('sem prazo no padrão, o contrato não entra em "perto de renovar"', async () => {
    abrirContratos();
    fireEvent.click(await screen.findByRole('button', { name: /^Perto de renovar/ }));
    expect(await screen.findByText('Nenhum contrato aqui')).toBeTruthy();
  });
});

describe('T-304 · D-623 · D-1038 · reajuste do contrato pela diretoria', () => {
  it('o reajuste gera uma versão nova com a data de vigência e a anterior fica no histórico', async () => {
    abrirContratos('diretoria');
    const historico = await abrirDetalhe();
    expect(within(historico).getByText('desde 15/01/2026')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reajustar valor' }));
    fireEvent.change(screen.getByLabelText('Nova mensalidade (R$)'), { target: { value: '10500' } });
    fireEvent.change(screen.getByLabelText('Vale a partir de'), { target: { value: '2026-12-15' } });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar reajuste' }));
    const depois = await abrirDetalhe();
    expect(within(depois).getByText('desde 15/12/2026')).toBeTruthy();
    expect(within(depois).getByText('desde 15/01/2026')).toBeTruthy();
    expect(within(depois).getByText(/Vale hoje:/).textContent).toMatch(/9\.800,00/);
    expect(within(depois).getByText(/Reajuste para .*10\.500,00 a partir de 15\/12\/2026/)).toBeTruthy();
  });

  it('o reajuste fora da vigência do contrato não é enviado', async () => {
    abrirContratos('diretoria');
    await abrirDetalhe();
    fireEvent.click(screen.getByRole('button', { name: 'Reajustar valor' }));
    fireEvent.change(screen.getByLabelText('Vale a partir de'), { target: { value: '2027-02-01' } });
    expect(screen.getByText('Escolha um dia dentro da vigência do contrato.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Registrar reajuste' }).hasAttribute('disabled')).toBe(true);
  });
});

describe('T-304 · D-622 · PDF assinado do contrato', () => {
  it('o gestor envia o PDF assinado e passa a poder baixá-lo', async () => {
    abrirContratos();
    const secao = await abrirDetalhe('PDF assinado');
    expect(within(secao).getByText('Nenhum PDF assinado guardado.')).toBeTruthy();
    const pdf = new File(['%PDF-1.7\n%assinado\n'], 'contrato.pdf', { type: 'application/pdf' });
    fireEvent.change(within(secao).getByLabelText('Escolher o PDF assinado'), { target: { files: [pdf] } });
    fireEvent.click(within(secao).getByRole('button', { name: 'Enviar PDF assinado' }));
    expect(await within(secao).findByText(/Enviado em 02\/12\/2026/)).toBeTruthy();
    expect(within(secao).getByRole('button', { name: 'Baixar PDF' })).toBeTruthy();
  });

  it('arquivo que não é PDF é recusado com o motivo', async () => {
    abrirContratos();
    const secao = await abrirDetalhe('PDF assinado');
    const imagem = new File(['GIF89a imagem'], 'foto.gif', { type: 'image/gif' });
    fireEvent.change(within(secao).getByLabelText('Escolher o PDF assinado'), { target: { files: [imagem] } });
    fireEvent.click(within(secao).getByRole('button', { name: 'Enviar PDF assinado' }));
    expect(await within(secao).findByText('O arquivo não é um PDF. Escolha o PDF assinado.')).toBeTruthy();
  });
});
