import { criarCriarRascunhoDoPan } from '@central/aplicacao';
import {
  criarAcessoEmMemoria,
  criarAutenticadorEmMemoria,
  criarCanalDaEntregaEmMemoria,
  criarConfiancaEmMemoria,
  criarGeradorDeIdsFixosEmMemoria,
  criarGestaoEmMemoria,
  criarImportacaoDaFazendaExemploEmMemoria,
  criarLeitorDaCarteiraEmMemoria,
  criarLeitorDePapeisEmMemoria,
  criarLotacaoDaFazendaExemploEmMemoria,
  criarPadroesDocumentaisEmMemoria,
  criarPanDaFazendaExemploEmMemoria,
  criarPastosDaFazendaExemploEmMemoria,
  criarPlanejamentoDaFazendaExemploEmMemoria,
  criarRelogioEmMemoria,
  criarSegundoFatorEmMemoria,
  criarVinculosDeConsultorResponsavelEmMemoria,
} from '@central/aplicacao/testes';
import { paraInstante, sucesso, type UsuarioParaAutorizar } from '@central/dominio';
import { act, render, renderHook, waitFor } from '@testing-library/react';
import { useLayoutEffect, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { ligarCasosDeUso, type CasosDeUso } from '../../../app/composicao.ts';
import {
  consultorDeExemplo,
  exemplosDaCentral,
  ligarPadroesEmMemoria,
  paginaDoClienteDeExemplo,
} from '../../../app/composicaoDeExemplo.ts';
import { ProvedorDeCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { semearPan } from '../telas/panDeTeste.tsx';
import { usePanDaFazenda } from './usePanDaFazenda.ts';

const FAZENDA = 'fazenda-exemplo';
const ANO = 2027;
const USUARIO = 'usuario-do-pan';

const RESPONSAVEL: UsuarioParaAutorizar = {
  id: USUARIO,
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: FAZENDA }],
  equipeMaxima: ['consultor'],
};

function montarPan() {
  const pan = criarPanDaFazendaExemploEmMemoria();
  const relogio = criarRelogioEmMemoria(paraInstante(Date.parse('2026-12-02T15:00:00Z')));
  const papeis = criarLeitorDePapeisEmMemoria({});
  const carteira = criarLeitorDaCarteiraEmMemoria({});
  const casosDeUso = ligarCasosDeUso({
    autenticador: criarAutenticadorEmMemoria({
      contas: [],
      estadoInicial: { tipo: 'ativa', sessao: { usuarioId: USUARIO } },
    }),
    papeis,
    segundoFator: criarSegundoFatorEmMemoria({ relogio }),
    confianca: criarConfiancaEmMemoria(),
    relogio,
    carteira,
    fazendasDaPessoa: { lerFazendasDaPessoa: () => Promise.resolve(sucesso([])) },
    vinculos: criarVinculosDeConsultorResponsavelEmMemoria(),
    lotacao: criarLotacaoDaFazendaExemploEmMemoria(),
    pastagem: criarPastosDaFazendaExemploEmMemoria(),
    pan,
    importacao: criarImportacaoDaFazendaExemploEmMemoria(),
    planejamento: criarPlanejamentoDaFazendaExemploEmMemoria(),
    ...ligarPadroesEmMemoria(papeis, carteira),
    entregas: criarCanalDaEntregaEmMemoria(),
    ids: criarGeradorDeIdsFixosEmMemoria([]),
    paginaDoCliente: paginaDoClienteDeExemplo,
    gestao: criarGestaoEmMemoria({
      autor: { id: USUARIO, vinculos: [], equipeMaxima: [] },
      agora: '2026-12-02T15:00:00Z',
    }),
    padroesDocumentais: criarPadroesDocumentaisEmMemoria({
      autor: { id: USUARIO, vinculos: [], equipeMaxima: [] },
      relogio,
    }),
    acesso: criarAcessoEmMemoria().adaptadores,
    exemplos: exemplosDaCentral,
    consultor: consultorDeExemplo,
  });
  return { pan, casosDeUso };
}

async function semearRascunho(pan: ReturnType<typeof criarPanDaFazendaExemploEmMemoria>, casosDeUso: CasosDeUso) {
  const criado = await criarCriarRascunhoDoPan(pan)({ usuario: RESPONSAVEL, fazendaId: FAZENDA, ano: ANO });
  if (!criado.ok) throw new Error(`rascunho do PAN não foi criado: ${criado.erro.codigo}`);
  const editado = await casosDeUso.editarCelulaDoPan({
    usuario: RESPONSAVEL,
    fazendaId: FAZENDA,
    ano: ANO,
    categoria: 'garrote',
    mes: 1,
    celula: SEGUNDA_CELULA,
    revisao: criado.valor.revisao,
  });
  if (!editado.ok) throw new Error(`revisão inicial do PAN não foi semeada: ${editado.erro.codigo}`);
  return pan.pans.revisao(FAZENDA, ANO);
}

function comProvedor(casosDeUso: CasosDeUso) {
  return function Provedor({ children }: { readonly children: ReactNode }) {
    return <ProvedorDeCasosDeUso casosDeUso={casosDeUso}>{children}</ProvedorDeCasosDeUso>;
  };
}

const PRIMEIRA_CELULA = { tipo: 'suplemento', suplementoId: 'mineral-m', consumo: 100 } as const;
const SEGUNDA_CELULA = { tipo: 'suplemento', suplementoId: 'mineral-m', consumo: 120 } as const;

describe('D-724 · revisão do PAN guardada pelo hook de edição', () => {
  it('a primeira edição depois da leitura sai com a revisão lida, mesmo antes dos efeitos passivos', async () => {
    const { pan, casosDeUso } = montarPan();
    const revisaoInicial = await semearRascunho(pan, casosDeUso);
    const revisoesPedidas: number[] = [];
    const comEspiao: CasosDeUso = {
      ...casosDeUso,
      editarCelulaDoPan: (comando) => {
        revisoesPedidas.push(comando.revisao);
        return casosDeUso.editarCelulaDoPan(comando);
      },
    };
    const resultados: boolean[] = [];
    let jaEditou = false;

    function Sonda() {
      const acoes = usePanDaFazenda(FAZENDA, ANO);
      const pronta = acoes.leitura.tipo === 'pronto';
      useLayoutEffect(() => {
        if (!pronta || jaEditou) return;
        jaEditou = true;
        void acoes.editarCelula('garrote', 2, PRIMEIRA_CELULA).then((resultado) => resultados.push(resultado.ok));
      }, [acoes, pronta]);
      return null;
    }

    render(<Sonda />, { wrapper: comProvedor(comEspiao) });

    await waitFor(() => {
      expect(resultados).toEqual([true]);
    });
    expect(revisoesPedidas).toEqual([revisaoInicial]);
    expect(pan.pans.revisao(FAZENDA, ANO)).toBe(revisaoInicial + 1);
  });

  it('uma leitura antiga que chega depois da gravação não rebaixa a revisão do próximo comando', async () => {
    const { pan, casosDeUso } = montarPan();
    const revisaoInicial = await semearRascunho(pan, casosDeUso);
    const revisaoDaLeituraAntiga = revisaoInicial - 1;
    const revisoesPedidas: number[] = [];
    let leituras = 0;
    const comLeituraAtrasada: CasosDeUso = {
      ...casosDeUso,
      resumoDoPan: async (pedido) => {
        leituras += 1;
        const real = await casosDeUso.resumoDoPan(pedido);
        if (!real.ok || leituras === 1) return real;
        return sucesso({ ...real.valor, revisao: revisaoDaLeituraAntiga });
      },
      editarCelulaDoPan: (comando) => {
        revisoesPedidas.push(comando.revisao);
        return casosDeUso.editarCelulaDoPan(comando);
      },
    };

    const { result } = renderHook(() => usePanDaFazenda(FAZENDA, ANO), {
      wrapper: comProvedor(comLeituraAtrasada),
    });

    await waitFor(() => {
      expect(result.current.leitura.tipo).toBe('pronto');
    });

    await act(async () => {
      const editado = await result.current.editarCelula('garrote', 2, PRIMEIRA_CELULA);
      expect(editado.ok).toBe(true);
    });

    await waitFor(() => {
      expect(result.current.leitura.tipo === 'pronto' && result.current.leitura.pan.resumo.revisao).toBe(
        revisaoDaLeituraAntiga,
      );
    });

    await act(async () => {
      const editado = await result.current.editarCelula('garrote', 3, SEGUNDA_CELULA);
      expect(editado.ok).toBe(true);
    });

    expect(revisoesPedidas).toEqual([revisaoInicial, revisaoInicial + 1]);
    expect(pan.pans.revisao(FAZENDA, ANO)).toBe(revisaoInicial + 2);
  });

  it('a edição logo depois de publicar usa a revisão que a publicação gravou', async () => {
    const { pan, casosDeUso } = montarPan();
    await semearPan(pan);
    const revisaoAntesDaPublicacao = pan.pans.revisao(FAZENDA, ANO);
    const revisoesPedidas: number[] = [];
    const comEspiao: CasosDeUso = {
      ...casosDeUso,
      editarCelulaDoPan: (comando) => {
        revisoesPedidas.push(comando.revisao);
        return casosDeUso.editarCelulaDoPan(comando);
      },
    };

    const { result } = renderHook(() => usePanDaFazenda(FAZENDA, ANO), { wrapper: comProvedor(comEspiao) });

    await waitFor(() => {
      expect(result.current.leitura.tipo).toBe('pronto');
    });

    await act(async () => {
      const publicado = await result.current.publicar();
      expect(publicado.ok).toBe(true);
      const editado = await result.current.editarCelula('garrote', 2, PRIMEIRA_CELULA);
      expect(editado.ok).toBe(true);
    });

    expect(revisoesPedidas).toEqual([revisaoAntesDaPublicacao + 1]);
    expect(pan.pans.revisao(FAZENDA, ANO)).toBe(revisaoAntesDaPublicacao + 2);
  });
});
