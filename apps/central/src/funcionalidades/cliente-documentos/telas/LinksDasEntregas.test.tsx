import type { DadosDasEntregasDaTelaDeDocumentos, PaginaDoCliente } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { criarLeitorDeVinculosEmMemoria } from '@central/aplicacao/testes';
import { abrirComoPapel, CONSULTOR_DE_TESTE } from '../../../app/cenarioDeTeste';
import { paginaDoClienteDeExemplo } from '../../../app/composicaoDeExemplo';
import type { LinksDaEntrega } from '../../entrega/portas.ts';

const BASE = '/fazendas/fazenda-exemplo/entregas';
const ENDERECO = 'https://projeto.supabase.co/functions/v1/abrir-entrega?token=abc123';

const CONTEUDO: DadosDasEntregasDaTelaDeDocumentos = {
  ano: 2026,
  totalNoAno: 3,
  entregas: [
    {
      id: 'e-relatorio',
      nome: 'Relatório de visita 2026',
      versao: 'v1',
      entregueEm: '01/12',
      situacao: 'entregue',
      textoDaSituacao: 'Entregue 01/12',
      aberturas: {
        quantidade: 0,
        ultima: null,
      },
      link: {
        situacao: 'sem_link',
      },
    },
    {
      id: 'e-pan',
      pdf: {
        tipo: 'pan',
        ano: 2026,
        versao: 3,
      },
      nome: 'PAN 2026',
      versao: 'v3',
      entregueEm: '10/11',
      situacao: 'entregue',
      textoDaSituacao: 'Entregue 10/11',
      aberturas: {
        quantidade: 2,
        ultima: '20/11 18:30',
      },
      link: {
        situacao: 'ativo',
        linkId: 'link-pan',
        venceEm: '10/12',
      },
    },
    {
      id: 'e-fechamento',
      nome: 'Fechamento de consumo 2026',
      versao: 'v2',
      entregueEm: '05/10',
      situacao: 'entregue',
      textoDaSituacao: 'Entregue 05/10',
      aberturas: {
        quantidade: 0,
        ultima: null,
      },
      link: {
        situacao: 'vencido',
        linkId: 'link-fechamento',
        venceuEm: '04/11',
      },
    },
  ],
  rascunho: {
    titulo: 'Relatório de visita 2026',
    paginas: 0,
    comentario: '',
    validadeEmDias: 30,
    canais: [],
    versoes: [
      {
        versao: 'v1',
        texto: 'publicada 01/12',
        detalhes: [],
      },
    ],
  },
};

const PAGINA: PaginaDoCliente = {
  ...paginaDoClienteDeExemplo,
  documentos: {
    ...paginaDoClienteDeExemplo.documentos,
    entregas: () => Promise.resolve(sucesso({ origem: 'real', conteudo: CONTEUDO })),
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

describe('D-949 · D-1009 · o consultor secundário vê o link mas não mexe nele', () => {
  it('sem gerar, renovar nem revogar: a linha mostra só o estado do link', async () => {
    const vinculos = criarLeitorDeVinculosEmMemoria({
      [CONSULTOR_DE_TESTE.usuarioId]: {
        id: CONSULTOR_DE_TESTE.usuarioId,
        vinculos: [{ papel: 'consultor_secundario', fazendaId: 'fazenda-exemplo' }],
        equipeMaxima: ['consultor'],
      },
    });
    abrirComoPapel('consultor', BASE, { paginaDoCliente: PAGINA, linksDaEntrega: criarLinks(), vinculos });
    const tabela = await screen.findByRole('table', { name: 'Entregas ao cliente' });
    expect(within(tabela).getByText('Vence 10/12')).toBeTruthy();
    expect(within(tabela).getByText('Sem link')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^(Gerar link|Renovar|Revogar):/ })).toBeNull();
  });
});
