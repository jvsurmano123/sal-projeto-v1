import { describe, expect, it } from 'vitest';
import type { CurvaDeGanhoDoGrupo } from '../padroes/padraoDeManejo.ts';
import type { ComposicaoDoLote } from '../rebanho/composicaoDoLote.ts';
import { cabecasDeTeste, curvaDeGanhoDeTeste, pesoMedioDeTeste } from '../testes/index.ts';
import { curvaDaPremissa, sugerirPremissaDoLote } from './premissaDoLote.ts';

const DISTRIBUICAO_DA_SPEC_0005 = [0.16, 0.18, 0.15, 0.09, 0.06, 0.05, 0.02, 0.01, 0, 0.04, 0.09, 0.15];

function curvaDoGrupo(grupo: string, pesoDeSaidaEmQuilos: number): CurvaDeGanhoDoGrupo {
  return {
    grupo,
    curva: curvaDeGanhoDeTeste({
      ganhoAnualPorCabeca: 5.5,
      pesoDeSaidaEmQuilos,
      distribuicaoMensal: DISTRIBUICAO_DA_SPEC_0005,
    }),
  };
}

const CURVAS_DA_SPEC_0005: ReadonlyArray<CurvaDeGanhoDoGrupo> = [
  curvaDoGrupo('Boi', 525),
  curvaDoGrupo('Garrote', 300),
  curvaDoGrupo('Bezerro', 420),
];

function loteCom(composicao: ComposicaoDoLote) {
  return { loteId: 'lote-1', composicao };
}

describe('spec 0006 F-04 · sugerirPremissaDoLote: sugestão inicial pelo grupo da categoria', () => {
  it.each([
    ['boi_terminacao', 'Boi', 525],
    ['boi_magro', 'Boi', 525],
    ['garrote', 'Garrote', 300],
    ['tourinho', 'Garrote', 300],
    ['bezerro_desmamado', 'Bezerro', 420],
    ['bezerra_desmamada', 'Bezerro', 420],
  ] as const)('lote de %s recebe o grupo %s com o peso de venda da curva', (categoria, grupo, pesoDeVenda) => {
    const premissa = sugerirPremissaDoLote(
      loteCom([{ categoria, cabecas: cabecasDeTeste(20), pesoMedio: pesoMedioDeTeste(300, 'pesagem') }]),
      CURVAS_DA_SPEC_0005,
    );

    expect(premissa).toEqual({ loteId: 'lote-1', curva: { grupo, pesoDeVendaEmQuilos: pesoDeVenda } });
  });

  it.each(['vaca_com_cria', 'novilha', 'touro', 'bezerro_mamando', 'a_revisar'] as const)(
    'lote de %s fica sem curva e mantém o peso de hoje',
    (categoria) => {
      const premissa = sugerirPremissaDoLote(
        loteCom([{ categoria, cabecas: cabecasDeTeste(30) }]),
        CURVAS_DA_SPEC_0005,
      );

      expect(premissa).toEqual({ loteId: 'lote-1', curva: null });
    },
  );

  it('lote misto usa a categoria com mais cabeças', () => {
    const premissa = sugerirPremissaDoLote(
      loteCom([
        { categoria: 'garrote', cabecas: cabecasDeTeste(12) },
        { categoria: 'boi_magro', cabecas: cabecasDeTeste(40) },
      ]),
      CURVAS_DA_SPEC_0005,
    );

    expect(premissa.curva?.grupo).toBe('Boi');
  });

  it('grupo sugerido que não existe no padrão de manejo deixa o lote sem curva', () => {
    const premissa = sugerirPremissaDoLote(loteCom([{ categoria: 'garrote', cabecas: cabecasDeTeste(50) }]), [
      curvaDoGrupo('Boi', 525),
    ]);

    expect(premissa.curva).toBeNull();
  });

  it('lote sem cabeças fica sem curva', () => {
    expect(sugerirPremissaDoLote(loteCom([]), CURVAS_DA_SPEC_0005).curva).toBeNull();
  });
});

describe('spec 0006 F-04 · curvaDaPremissa: curva do grupo com o peso de venda da premissa', () => {
  it('premissa sem curva devolve null e o lote mantém o peso de hoje', () => {
    expect(curvaDaPremissa({ loteId: 'lote-1', curva: null }, CURVAS_DA_SPEC_0005)).toEqual({ ok: true, valor: null });
  });

  it('troca o peso de saída da curva pelo peso de venda editado e mantém o ganho e a distribuição', () => {
    const resultado = curvaDaPremissa(
      { loteId: 'lote-1', curva: { grupo: 'Boi', pesoDeVendaEmQuilos: 540 } },
      CURVAS_DA_SPEC_0005,
    );

    expect(resultado.ok && resultado.valor).toEqual({
      ganhoAnualPorCabeca: 5.5,
      pesoDeSaidaEmQuilos: 540,
      distribuicaoMensal: DISTRIBUICAO_DA_SPEC_0005,
    });
  });

  it('recusa grupo que não está no padrão de manejo e diz o lote', () => {
    expect(
      curvaDaPremissa(
        { loteId: 'lote-1', curva: { grupo: 'Desponte', pesoDeVendaEmQuilos: 525 } },
        CURVAS_DA_SPEC_0005,
      ),
    ).toEqual({ ok: false, erro: { codigo: 'grupo_da_curva_desconhecido', loteId: 'lote-1', grupo: 'Desponte' } });
  });

  it.each([0, -10, Number.NaN])('recusa peso de venda %s e diz o lote', (peso) => {
    expect(
      curvaDaPremissa({ loteId: 'lote-1', curva: { grupo: 'Boi', pesoDeVendaEmQuilos: peso } }, CURVAS_DA_SPEC_0005),
    ).toEqual({ ok: false, erro: { codigo: 'peso_de_venda_invalido', loteId: 'lote-1', informado: peso } });
  });
});
