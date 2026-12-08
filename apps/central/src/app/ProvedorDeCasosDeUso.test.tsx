import { paraInstante, sucesso } from '@central/dominio';
import {
  criarAcessoEmMemoria,
  criarAutenticadorEmMemoria,
  criarCanalDaEntregaEmMemoria,
  criarGeradorDeIdsFixosEmMemoria,
  criarGestaoEmMemoria,
  criarPadroesDocumentaisEmMemoria,
  criarConfiancaEmMemoria,
  criarLeitorDaCarteiraEmMemoria,
  criarPanDaFazendaExemploEmMemoria,
  criarLeitorDePapeisEmMemoria,
  criarImportacaoDaFazendaExemploEmMemoria,
  criarLotacaoDaFazendaExemploEmMemoria,
  criarPastosDaFazendaExemploEmMemoria,
  criarPlanejamentoDaFazendaExemploEmMemoria,
  criarRelogioEmMemoria,
  criarVinculosDeConsultorResponsavelEmMemoria,
  criarSegundoFatorEmMemoria,
} from '@central/aplicacao/testes';
import { render, renderHook, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ligarCasosDeUso, type CasosDeUso } from './composicao';
import {
  consultorDeExemplo,
  exemplosDaCentral,
  ligarPadroesEmMemoria,
  paginaDoClienteDeExemplo,
} from './composicaoDeExemplo';
import { ProvedorDeCasosDeUso, useCasosDeUso } from './ProvedorDeCasosDeUso';

function TelaQueUsaCasosDeUso({ esperado }: { esperado: CasosDeUso }) {
  return <p>{useCasosDeUso() === esperado ? 'recebeu da composição' : 'recebeu outro'}</p>;
}

describe('ADR 0010 · ENG-214 · ProvedorDeCasosDeUso entrega às telas os casos de uso da composição', () => {
  it('a tela recebe pelo useCasosDeUso exatamente o objeto montado em app/composicao.ts', () => {
    const relogio = criarRelogioEmMemoria(paraInstante(0));
    const papeis = criarLeitorDePapeisEmMemoria({});
    const carteira = criarLeitorDaCarteiraEmMemoria({});
    const casosDeUso = ligarCasosDeUso({
      autenticador: criarAutenticadorEmMemoria({ contas: [] }),
      papeis,
      segundoFator: criarSegundoFatorEmMemoria({ relogio }),
      confianca: criarConfiancaEmMemoria(),
      relogio,
      carteira,
      fazendasDaPessoa: { lerFazendasDaPessoa: () => Promise.resolve(sucesso([])) },
      vinculos: criarVinculosDeConsultorResponsavelEmMemoria(),
      lotacao: criarLotacaoDaFazendaExemploEmMemoria(),
      pastagem: criarPastosDaFazendaExemploEmMemoria(),
      pan: criarPanDaFazendaExemploEmMemoria(),
      importacao: criarImportacaoDaFazendaExemploEmMemoria(),
      planejamento: criarPlanejamentoDaFazendaExemploEmMemoria(),
      ...ligarPadroesEmMemoria(papeis, carteira),
      entregas: criarCanalDaEntregaEmMemoria(),
      ids: criarGeradorDeIdsFixosEmMemoria([]),
      paginaDoCliente: paginaDoClienteDeExemplo,
      gestao: criarGestaoEmMemoria({
        autor: { id: 'u', vinculos: [], equipeMaxima: [] },
        agora: '2026-12-02T15:00:00Z',
      }),
      padroesDocumentais: criarPadroesDocumentaisEmMemoria({
        autor: { id: 'u', vinculos: [], equipeMaxima: [] },
        relogio,
      }),
      acesso: criarAcessoEmMemoria().adaptadores,
      exemplos: exemplosDaCentral,
      consultor: consultorDeExemplo,
    });

    render(
      <ProvedorDeCasosDeUso casosDeUso={casosDeUso}>
        <TelaQueUsaCasosDeUso esperado={casosDeUso} />
      </ProvedorDeCasosDeUso>,
    );

    expect(screen.getByText('recebeu da composição')).toBeTruthy();
  });

  it('useCasosDeUso fora do provedor falha dizendo onde montar o provedor', () => {
    expect(() => renderHook(() => useCasosDeUso())).toThrow(
      'useCasosDeUso precisa estar dentro do ProvedorDeCasosDeUso.',
    );
  });
});
