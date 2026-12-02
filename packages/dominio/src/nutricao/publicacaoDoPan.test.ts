import { describe, expect, it } from 'vitest';
import { ErroInterno } from '../compartilhado/erroInterno.ts';
import { criarDocumentoVersionado, editarRascunho, versaoVigente } from '../documento-versionado/index.ts';
import {
  cabecasDeTeste,
  diaDeTeste,
  gramasPorCabecaDiaDeTeste,
  mesDoAnoDeTeste,
  pesoDoSacoDeTeste,
  reaisPorKgDeTeste,
} from '../testes/index.ts';
import { VERSAO_REGRA_DO_PAN, type CelulaDoPan, type VersaoDoPan } from './pan.ts';
import { publicarPan, type DocumentoDoPan } from './publicacaoDoPan.ts';

const JANEIRO = 1;
const FEVEREIRO = 2;
const PADROES = [{ tipo: 'categorias', numero: 1 }] as const;

function versaoDoPan(celulaDeFevereiro: CelulaDoPan): VersaoDoPan {
  return {
    ano: 2027,
    celulas: [
      {
        categoria: 'garrote',
        mes: mesDoAnoDeTeste(JANEIRO),
        cabecas: cabecasDeTeste(250),
        celula: { tipo: 'suplemento', suplemento: 'mineral-m', consumo: gramasPorCabecaDiaDeTeste(100) },
      },
      {
        categoria: 'garrote',
        mes: mesDoAnoDeTeste(FEVEREIRO),
        cabecas: cabecasDeTeste(250),
        celula: celulaDeFevereiro,
      },
    ],
    suplementos: [{ suplemento: 'mineral-m', pesoDoSaco: pesoDoSacoDeTeste(25), custoPorKg: reaisPorKgDeTeste(2.8) }],
  };
}

function panPublicado(): DocumentoDoPan {
  const resultado = publicarPan(criarDocumentoVersionado(versaoDoPan({ tipo: 'sem_suplementacao' })), {
    dia: diaDeTeste('2027-01-10'),
    padroes: PADROES,
  });
  if (!resultado.ok) {
    throw new ErroInterno(`publicação do PAN falhou: ${resultado.erro.codigo}`);
  }
  return resultado.valor;
}

describe('D-724 · D-722 · spec 0006 (R-08, R-12) · publicar o PAN', () => {
  it('publica o PAN válido como v1, com as versões de padrão e a versão da regra do PAN', () => {
    const vigente = versaoVigente(panPublicado());

    expect(vigente?.numero).toBe(1);
    expect(vigente?.vigenteDesde).toBe(diaDeTeste('2027-01-10'));
    expect(vigente?.versoesUsadas).toEqual({ padroes: PADROES, regra: VERSAO_REGRA_DO_PAN });
  });

  it('R-09: recusa publicar o PAN com célula vazia em categoria com cabeças e devolve as células', () => {
    const documento = editarRascunho(panPublicado(), versaoDoPan({ tipo: 'vazia' }));

    const resultado = publicarPan(documento, { dia: diaDeTeste('2027-02-01'), padroes: PADROES });

    expect(resultado).toEqual({
      ok: false,
      erro: {
        codigo: 'conteudo_invalido',
        motivo: {
          codigo: 'celulas_vazias_com_cabecas',
          celulas: [{ categoria: 'garrote', mes: FEVEREIRO }],
        },
      },
    });
  });

  it('a versão publicada do PAN não muda: editar abre o rascunho baseado na v1', () => {
    const documento = editarRascunho(panPublicado(), versaoDoPan({ tipo: 'vazia' }));

    expect(documento.rascunho?.baseadoNa).toBe(1);
    expect(versaoVigente(documento)?.conteudo.celulas[1]?.celula).toEqual({ tipo: 'sem_suplementacao' });
  });
});
