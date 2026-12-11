import type { PapelDaPessoaNaFazenda } from '@central/dominio';
import { sucesso } from '@central/dominio';
import { configure, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirCentral, ADMIN_DA_FAZENDA_DE_TESTE, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';
import { permissoesDaPessoaNaFazenda } from '../../../app/permissoesDeTeste';
import type { ExemplosDaFazenda } from '../portas.ts';

configure({ asyncUtilTimeout: 5_000 });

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
    abrirExtrato('leitura', () => Promise.resolve(sucesso({ origem: 'banco', conteudo: VAZIO })));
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
