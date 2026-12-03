import { describe, expect, it } from 'vitest';
import { criarDiaDaFazenda } from '../compartilhado/datas.ts';
import {
  conteudoVazioDoPadrao,
  TIPOS_DE_PADRAO_DOCUMENTAL,
  type ConteudoDaSaude,
  type ConteudoDasMetas,
  type ConteudoDaTrilha,
  type ConteudoDosFatores,
} from './padroesDocumentais.ts';
import {
  editarPadraoDocumental,
  publicarPadraoDocumental,
  validarPadraoDocumental,
} from './validacaoDosPadroesDocumentais.ts';

function dia(texto: string) {
  const criado = criarDiaDaFazenda(texto);
  if (!criado.ok) throw new Error(texto);
  return criado.valor;
}

const FATORES: ConteudoDosFatores = {
  tipo: 'fatores',
  fatores: [{ escore: 3, rotulo: 'bom', fator: 1 }],
  tolerancias: [{ id: 'mineral', suplemento: 'Mineral', minimo: 60, maximo: 120, observacao: '' }],
};

const SAUDE: ConteudoDaSaude = {
  tipo: 'saude',
  pesos: [
    { id: 'resultados', rotulo: 'Resultados', percentual: 60, restricao: '' },
    { id: 'alertas', rotulo: 'Alertas', percentual: 40, restricao: '' },
  ],
  tempos: [],
  capacidades: [],
};

describe('padrões documentais versionados (D-047)', () => {
  it.each(TIPOS_DE_PADRAO_DOCUMENTAL)('%s vazio não publica: precisa de ao menos um item', (tipo) => {
    expect(validarPadraoDocumental(conteudoVazioDoPadrao(tipo))).toEqual({
      ok: false,
      erro: { codigo: 'padrao_sem_itens' },
    });
  });

  it('T-603 · tolerância com máximo menor que o mínimo é inválida', () => {
    const invalido: ConteudoDosFatores = {
      ...FATORES,
      tolerancias: [{ id: 'mineral', suplemento: 'Mineral', minimo: 90, maximo: 80, observacao: '' }],
    };
    expect(validarPadraoDocumental(invalido)).toEqual({
      ok: false,
      erro: { codigo: 'tolerancia_com_maximo_menor_que_minimo', id: 'mineral' },
    });
    expect(validarPadraoDocumental(FATORES).ok).toBe(true);
  });

  it('T-608 · os pesos da nota de saúde precisam somar 100% (D-643)', () => {
    expect(validarPadraoDocumental(SAUDE).ok).toBe(true);
    const fora = { ...SAUDE, pesos: SAUDE.pesos.map((p) => ({ ...p, percentual: 30 })) };
    expect(validarPadraoDocumental(fora)).toEqual({ ok: false, erro: { codigo: 'pesos_nao_somam_100', soma: 60 } });
  });

  it('T-606 · indicador sem faixa "na meta" não publica (D-154)', () => {
    const metas: ConteudoDasMetas = {
      tipo: 'metas',
      indicadores: [
        {
          id: 'gmd',
          nome: 'GMD',
          unidade: 'kg/cab/dia',
          logica: 'Maior é melhor',
          grupo: 'nucleo',
          faixas: [{ estado: 'danger', texto: 'Crítico', peso: 1 }],
        },
      ],
    };
    expect(validarPadraoDocumental(metas)).toEqual({
      ok: false,
      erro: { codigo: 'indicador_sem_faixa_na_meta', id: 'gmd' },
    });
  });

  it('linhas com id repetido ou texto vazio são recusadas', () => {
    const repetido: ConteudoDaTrilha = {
      tipo: 'trilha',
      artigos: [
        { id: 'a1', titulo: 'PBC', trilha: 'Primeiro mês', publico: 'Consultor novo' },
        { id: 'a1', titulo: 'PAN', trilha: 'Primeiro mês', publico: 'Consultor novo' },
      ],
    };
    expect(validarPadraoDocumental(repetido)).toEqual({ ok: false, erro: { codigo: 'id_repetido', id: 'a1' } });
    const vazio: ConteudoDaTrilha = { tipo: 'trilha', artigos: [{ id: 'a1', titulo: ' ', trilha: 'x', publico: 'y' }] };
    expect(validarPadraoDocumental(vazio)).toEqual({
      ok: false,
      erro: { codigo: 'texto_obrigatorio', campo: 'titulo' },
    });
  });

  it('publicar gera a v1 a partir do rascunho e a próxima edição vira rascunho baseado nela', () => {
    const rascunho = editarPadraoDocumental(null, SAUDE);
    const publicado = publicarPadraoDocumental(rascunho, dia('2026-12-03'));
    if (!publicado.ok) throw new Error(publicado.erro.codigo);
    expect(publicado.valor.versoes.map(({ numero }) => numero)).toEqual([1]);
    expect(publicado.valor.rascunho).toBeNull();
    const editado = editarPadraoDocumental(publicado.valor, SAUDE);
    expect(editado.rascunho?.baseadoNa).toBe(1);
  });

  it('publicar com rascunho inválido devolve o motivo e não cria versão', () => {
    const rascunho = editarPadraoDocumental(null, { ...SAUDE, pesos: [] });
    expect(publicarPadraoDocumental(rascunho, dia('2026-12-03'))).toEqual({
      ok: false,
      erro: { codigo: 'conteudo_invalido', motivo: { codigo: 'padrao_sem_itens' } },
    });
  });
});
