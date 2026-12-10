import type { PaginaDoCliente } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { abrirComoPapel, AGORA_DE_TESTE } from '../../../app/cenarioDeTeste';
import { paginaDoClienteDeExemplo } from '../../../app/composicaoDeExemplo';
import { entregasDaTela, type LinhasDasEntregasDaTela } from '../../../plataforma/supabase/nucleo/entregasDaTela.ts';
import type { LinksDaEntrega } from '../../entrega/portas.ts';

const BASE = '/fazendas/fazenda-exemplo/entregas';
const ENDERECO = 'https://projeto.supabase.co/functions/v1/abrir-entrega?token=abc123';

const LINHAS: LinhasDasEntregasDaTela = {
  anoAtual: 2026,
  agora: AGORA_DE_TESTE,
  fuso: 'America/Cuiaba',
  entregas: [
    { id: 'e-pan', documento_versao_id: 'v-pan', entregue_em: '2026-11-10T13:00:00Z' },
    { id: 'e-relatorio', documento_versao_id: 'v-relatorio', entregue_em: '2026-12-01T19:00:00Z' },
    { id: 'e-fechamento', documento_versao_id: 'v-fechamento', entregue_em: '2026-10-05T13:00:00Z' },
  ],
  versoes: [
    { id: 'v-pan', documento_id: 'd-pan', numero: 3, publicado_em: '2026-11-09T13:00:00Z' },
    { id: 'v-relatorio', documento_id: 'd-relatorio', numero: 1, publicado_em: '2026-12-01T19:00:00Z' },
    { id: 'v-fechamento', documento_id: 'd-fechamento', numero: 2, publicado_em: '2026-10-05T13:00:00Z' },
  ],
  documentos: [
    { id: 'd-pan', tipo: 'pan', ano: 2026, versao_publicada_id: 'v-pan' },
    { id: 'd-relatorio', tipo: 'relatorio_visita', ano: 2026, versao_publicada_id: 'v-relatorio' },
    { id: 'd-fechamento', tipo: 'fechamento_consumo', ano: 2026, versao_publicada_id: 'v-fechamento' },
  ],
  leituras: [{ entrega_id: 'e-pan', usuario_id: 'dono', lida_em: '2026-11-11T12:00:00Z' }],
  aberturas: [{ entrega_id: 'e-pan', aberta_em: '2026-11-20T22:30:00Z' }],
  links: [
    {
      id: 'link-pan',
      entrega_id: 'e-pan',
      criado_em: '2026-11-10T13:05:00Z',
      vence_em: '2026-12-10T13:05:00Z',
      revogado_em: null,
    },
    {
      id: 'link-fechamento',
      entrega_id: 'e-fechamento',
      criado_em: '2026-10-05T13:05:00Z',
      vence_em: '2026-11-04T13:05:00Z',
      revogado_em: null,
    },
  ],
};

const PAGINA: PaginaDoCliente = {
  ...paginaDoClienteDeExemplo,
  documentos: {
    ...paginaDoClienteDeExemplo.documentos,
    entregas: () => Promise.resolve(sucesso({ origem: 'real', conteudo: entregasDaTela(LINHAS) })),
  },
};

function criarLinks(): LinksDaEntrega & { readonly chamadas: string[] } {
  const chamadas: string[] = [];
  return {
    chamadas,
    gerar: (entregaId) => {
      chamadas.push(`gerar ${entregaId}`);
      return Promise.resolve(sucesso({ linkId: 'novo', endereco: ENDERECO, venceEm: '2027-01-01T15:00:00Z' }));
    },
    renovar: (linkId) => {
      chamadas.push(`renovar ${linkId}`);
      return Promise.resolve(sucesso({ linkId, venceEm: '2027-01-01T15:00:00Z' }));
    },
    revogar: (linkId) => {
      chamadas.push(`revogar ${linkId}`);
      return Promise.resolve(sucesso('revogado' as const));
    },
  };
}

function abrir(links: LinksDaEntrega) {
  return abrirComoPapel('consultor', BASE, { paginaDoCliente: PAGINA, linksDaEntrega: links });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('T-270 · D-949 · entregas lidas do banco com aberturas e link', () => {
  it('relatório da visita e fechamento aparecem com tipo e versão, e cada linha mostra as aberturas', async () => {
    abrir(criarLinks());
    const tabela = await screen.findByRole('table', { name: 'Entregas ao cliente' });
    expect(within(tabela).getByText('Relatório de visita 2026')).toBeTruthy();
    expect(within(tabela).getByText('Fechamento de consumo 2026')).toBeTruthy();
    expect(within(tabela).getByText('v2')).toBeTruthy();
    expect(within(tabela).getByText('Aberta 2 vezes · última 20/11 18:30')).toBeTruthy();
    expect(within(tabela).getAllByText('Ainda não aberta')).toHaveLength(2);
    expect(within(tabela).getByText('Vence 10/12')).toBeTruthy();
    expect(within(tabela).getByText('Vencido em 04/11')).toBeTruthy();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
    expect(screen.queryByText(/Indisponível/)).toBeNull();
  });

  it('gerar o link chama a RPC pela porta, mostra o endereço uma vez e copia', async () => {
    const links = criarLinks();
    const escrever = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: escrever }, configurable: true });
    abrir(links);
    fireEvent.click(await screen.findByRole('button', { name: 'Gerar link: Relatório de visita 2026' }));
    const painel = await screen.findByRole('region', { name: 'Link seguro de Relatório de visita 2026 v1' });
    expect(within(painel).getByDisplayValue(ENDERECO)).toBeTruthy();
    expect(within(painel).getByText('Link de Relatório de visita 2026 v1 · vence 01/01')).toBeTruthy();
    fireEvent.click(within(painel).getByRole('button', { name: 'Copiar link' }));
    expect(await within(painel).findByText(/Link copiado/)).toBeTruthy();
    expect(escrever).toHaveBeenCalledWith(ENDERECO);
    expect(links.chamadas).toEqual(['gerar e-relatorio']);
  });

  it('renovar e revogar usam o link da linha e avisam o resultado', async () => {
    const links = criarLinks();
    abrir(links);
    fireEvent.click(await screen.findByRole('button', { name: 'Renovar: Fechamento de consumo 2026' }));
    expect(await screen.findByText('Link de Fechamento de consumo 2026 renovado: vence 01/01.')).toBeTruthy();
    fireEvent.click(await screen.findByRole('button', { name: 'Revogar: PAN 2026' }));
    expect(await screen.findByText(/Link de PAN 2026 revogado/)).toBeTruthy();
    expect(links.chamadas).toEqual(['renovar link-fechamento', 'revogar link-pan']);
  });

  it('a recusa do servidor vira um aviso com o motivo e nada aparece para copiar', async () => {
    abrir({ ...criarLinks(), gerar: () => Promise.resolve(falha({ codigo: 'sem_permissao' })) });
    fireEvent.click(await screen.findByRole('button', { name: 'Gerar link: Relatório de visita 2026' }));
    expect(await screen.findByText('O seu papel não mexe no link desta entrega.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Copiar link' })).toBeNull();
  });
});
