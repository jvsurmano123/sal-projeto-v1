import { describe, expect, it } from 'vitest';
import {
  criarDocumentoVersionado,
  editarRascunho,
  versaoVigente,
} from '../documento-versionado/documentoVersionado.ts';
import { diaDeTeste } from '../testes/index.ts';
import {
  padraoDeManejoVigente,
  publicarPadraoDeManejo,
  validarPadraoDeManejo,
  VERSAO_REGRA_DO_PADRAO_DE_MANEJO,
  type PadraoDeManejoInformado,
} from './padraoDeManejo.ts';

const DISTRIBUICAO_DA_SPEC_0005 = [0.16, 0.18, 0.15, 0.09, 0.06, 0.05, 0.02, 0.01, 0, 0.04, 0.09, 0.15];

const PADRAO_DO_NUCLEO: PadraoDeManejoInformado = {
  parametros: {
    ofertaDeForragemNasAguas: 0.05,
    ofertaDeForragemNaSeca: 0.05,
    consumoDoPesoVivo: 0.025,
    faixasDeLotacao: { limiteDoVerde: 1, limiteDoAmarelo: 1.1 },
    mesDeInicioDasAguas: 11,
    materiaSecaDaSilagem: 0.33,
    toneladasDeSilagemPorHectare: 40,
  },
  tamanhoMaximoDeLote: { bezerros: 240, garrotes: 120, engorda: 80, bezerras: 360, novilhas_vacas: 180 },
  curvasDeGanho: [
    {
      grupo: 'Repasse',
      curva: { ganhoAnualPorCabeca: 6, pesoDeSaidaEmQuilos: 525, distribuicaoMensal: DISTRIBUICAO_DA_SPEC_0005 },
    },
  ],
};

const CURVA_QUE_SOMA_99 = [0.15, 0.18, 0.15, 0.09, 0.06, 0.05, 0.02, 0.01, 0, 0.04, 0.09, 0.15];

function comCurva(distribuicaoMensal: readonly number[], grupo = 'Repasse'): PadraoDeManejoInformado {
  return {
    ...PADRAO_DO_NUCLEO,
    curvasDeGanho: [{ grupo, curva: { ganhoAnualPorCabeca: 6, pesoDeSaidaEmQuilos: 525, distribuicaoMensal } }],
  };
}

describe('D-916 · D-918 · D-915 · validarPadraoDeManejo: parâmetros, tamanho máximo de lote e curvas de ganho', () => {
  it('aceita o padrão do núcleo (OF 5%, consumo 2,5% PV, faixas 1,00/1,10, lotes 240/120/80/360/180, curva da spec 0005)', () => {
    expect(validarPadraoDeManejo(PADRAO_DO_NUCLEO)).toEqual({ ok: true, valor: PADRAO_DO_NUCLEO });
  });

  it('recusa parâmetro de manejo inválido', () => {
    const informado = { ...PADRAO_DO_NUCLEO, parametros: { ...PADRAO_DO_NUCLEO.parametros, consumoDoPesoVivo: 0 } };

    expect(validarPadraoDeManejo(informado)).toEqual({
      ok: false,
      erro: { codigo: 'parametro_de_manejo_invalido', campo: 'consumoDoPesoVivo', informado: 0 },
    });
  });

  it('D-912: recusa faixa em que o amarelo não passa do verde', () => {
    const faixasDeLotacao = { limiteDoVerde: 1.1, limiteDoAmarelo: 1 };
    const informado = { ...PADRAO_DO_NUCLEO, parametros: { ...PADRAO_DO_NUCLEO.parametros, faixasDeLotacao } };

    expect(validarPadraoDeManejo(informado).ok).toBe(false);
  });

  it('D-918: recusa tamanho máximo de lote zero', () => {
    const informado = {
      ...PADRAO_DO_NUCLEO,
      tamanhoMaximoDeLote: { ...PADRAO_DO_NUCLEO.tamanhoMaximoDeLote, engorda: 0 },
    };

    expect(validarPadraoDeManejo(informado)).toEqual({
      ok: false,
      erro: { codigo: 'tamanho_maximo_de_lote_invalido', classe: 'engorda', informado: 0 },
    });
  });

  it('recusa curva de ganho que não soma 100% e diz o grupo', () => {
    const resultado = validarPadraoDeManejo(comCurva(CURVA_QUE_SOMA_99));

    expect(resultado).toMatchObject({
      ok: false,
      erro: { codigo: 'curva_de_ganho_invalida', grupo: 'Repasse', motivo: { codigo: 'curva_de_ganho_nao_soma_1' } },
    });
  });

  it('recusa grupo de curva sem nome', () => {
    expect(validarPadraoDeManejo(comCurva(DISTRIBUICAO_DA_SPEC_0005, '  '))).toEqual({
      ok: false,
      erro: { codigo: 'grupo_da_curva_sem_nome' },
    });
  });

  it('recusa dois grupos de curva com o mesmo nome', () => {
    const informado = {
      ...PADRAO_DO_NUCLEO,
      curvasDeGanho: [...PADRAO_DO_NUCLEO.curvasDeGanho, ...PADRAO_DO_NUCLEO.curvasDeGanho],
    };

    expect(validarPadraoDeManejo(informado)).toEqual({
      ok: false,
      erro: { codigo: 'grupo_da_curva_repetido', grupo: 'Repasse' },
    });
  });
});

describe('D-047 · D-722 · publicarPadraoDeManejo: o padrão tem versão e a publicada não muda', () => {
  it('publica a v1 no dia com a versão da regra e fecha o rascunho', () => {
    const publicado = publicarPadraoDeManejo(criarDocumentoVersionado(PADRAO_DO_NUCLEO), diaDeTeste('2027-01-10'));

    expect(publicado).toEqual({
      ok: true,
      valor: {
        rascunho: null,
        versoes: [
          {
            numero: 1,
            conteudo: PADRAO_DO_NUCLEO,
            vigenteDesde: diaDeTeste('2027-01-10'),
            versoesUsadas: { padroes: [], regra: VERSAO_REGRA_DO_PADRAO_DE_MANEJO },
          },
        ],
      },
    });
  });

  it('curva que não soma 100% não publica', () => {
    const publicado = publicarPadraoDeManejo(
      criarDocumentoVersionado(comCurva(CURVA_QUE_SOMA_99)),
      diaDeTeste('2027-01-10'),
    );

    expect(publicado).toMatchObject({
      ok: false,
      erro: { codigo: 'conteudo_invalido', motivo: { codigo: 'curva_de_ganho_invalida', grupo: 'Repasse' } },
    });
  });

  it('publicar a v2 mantém a v1 igual', () => {
    const v1 = publicarPadraoDeManejo(criarDocumentoVersionado(PADRAO_DO_NUCLEO), diaDeTeste('2027-01-10'));
    if (!v1.ok) throw new Error('v1 não publicou');
    const novo = { ...PADRAO_DO_NUCLEO, parametros: { ...PADRAO_DO_NUCLEO.parametros, consumoDoPesoVivo: 0.022 } };

    const v2 = publicarPadraoDeManejo(editarRascunho(v1.valor, novo), diaDeTeste('2027-01-10'));

    if (!v2.ok) throw new Error('v2 não publicou');
    expect(v2.valor.versoes[0]).toEqual(v1.valor.versoes[0]);
    expect(versaoVigente(v2.valor)?.numero).toBe(2);
  });
});

describe('D-047 · padraoDeManejoVigente: o cálculo vivo usa a última versão publicada', () => {
  it('sem versão publicada devolve undefined', () => {
    expect(padraoDeManejoVigente(criarDocumentoVersionado(PADRAO_DO_NUCLEO))).toBeUndefined();
  });

  it('devolve o padrão da última versão com o número para o cálculo guardar (D-722)', () => {
    const v1 = publicarPadraoDeManejo(criarDocumentoVersionado(PADRAO_DO_NUCLEO), diaDeTeste('2027-01-10'));
    if (!v1.ok) throw new Error('v1 não publicou');

    expect(padraoDeManejoVigente(v1.valor)).toEqual({
      padrao: PADRAO_DO_NUCLEO,
      versao: { tipo: 'parametros_manejo', numero: 1 },
    });
  });

  it('versão publicada inválida é erro interno', () => {
    const corrompido = {
      rascunho: null,
      versoes: [
        {
          numero: 1,
          conteudo: comCurva(CURVA_QUE_SOMA_99),
          vigenteDesde: diaDeTeste('2027-01-10'),
          versoesUsadas: { padroes: [], regra: VERSAO_REGRA_DO_PADRAO_DE_MANEJO },
        },
      ],
    };

    expect(() => padraoDeManejoVigente(corrompido)).toThrow('versão 1 do padrão de manejo inválida');
  });
});
