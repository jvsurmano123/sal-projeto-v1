import { describe, expect, it } from 'vitest';
import { IDS_DO_CAMPO as I, pacoteDoCampoDeTeste } from '../testes/index.ts';
import { baixarInsumo, emGramas, juntarLinhas, recusar, somarQuilosDoCampo, tirarLinhas } from './apoio.ts';
import type { LinhaDoLote, LoteDoCampo } from './pacoteDoCampo.ts';

function linha(mudancas: Partial<LinhaDoLote> = {}): LinhaDoLote {
  return {
    id: 'linha-1',
    categoriaId: I.garrote,
    sexo: 'macho',
    era: '2025-06-01',
    racaId: null,
    racaFazendaId: null,
    cabecas: 10,
    pesoMedioKg: null,
    pesoDia: null,
    pesoEstimado: false,
    ...mudancas,
  };
}

function lote(...linhas: ReadonlyArray<LinhaDoLote>): LoteDoCampo {
  return { id: 'lote-1', codigo: null, nome: 'Lote', pastoId: null, ativo: true, composicao: linhas };
}

describe('ENG-002 · arredondamento e recusa sem campo opcional', () => {
  it('arredonda quilos em gramas e soma mantendo o saldo', () => {
    expect(emGramas(1.23456)).toBe(1235);
    expect(somarQuilosDoCampo(0.1, 0.2)).toBe(0.3);
  });

  it('monta o erro sem campo nem limite quando não foram informados', () => {
    expect(recusar('sem_itens')).toEqual({ ok: false, erro: { codigo: 'sem_itens' } });
  });
});

describe('D-333 · juntar linhas soma o rebanho e pondera o peso', () => {
  it('acrescenta a linha nova quando nenhuma é igual', () => {
    const existente = linha();
    const nova = linha({ categoriaId: I.boiMagro });
    expect(juntarLinhas([existente], [nova])).toEqual([existente, nova]);
  });

  it('soma as cabeças na linha de mesma categoria, sexo, era e raça', () => {
    const juntas = juntarLinhas([linha({ cabecas: 10 })], [linha({ id: 'linha-2', cabecas: 30 })]);
    expect(juntas).toMatchObject([{ id: 'linha-1', cabecas: 40 }]);
  });

  it('junta na linha certa quando o lote tem mais de uma linha', () => {
    const primeira = linha({ id: 'linha-1', cabecas: 10 });
    const segunda = linha({ id: 'linha-2', categoriaId: I.boiMagro, cabecas: 20 });
    const nova = linha({ id: 'linha-3', categoriaId: I.boiMagro, cabecas: 5 });
    expect(juntarLinhas([primeira, segunda], [nova])).toMatchObject([
      { id: 'linha-1', cabecas: 10 },
      { id: 'linha-2', cabecas: 25 },
    ]);
  });

  it('pondera o peso e mantém o dia mais antigo', () => {
    const antes = linha({ cabecas: 10, pesoMedioKg: 100, pesoDia: '2026-11-01' });
    const depois = linha({ id: 'linha-2', cabecas: 30, pesoMedioKg: 200, pesoDia: '2026-12-01' });
    expect(juntarLinhas([antes], [depois])[0]).toMatchObject({ pesoMedioKg: 175, pesoDia: '2026-11-01' });
    const invertido = linha({ cabecas: 30, pesoMedioKg: 200, pesoDia: '2026-12-01' });
    expect(juntarLinhas([invertido], [antes])[0]).toMatchObject({ pesoMedioKg: 175, pesoDia: '2026-11-01' });
  });

  it('usa o peso da linha nova quando a antiga está vazia', () => {
    const vazia = linha({ cabecas: 0, pesoMedioKg: null, pesoDia: null });
    const nova = linha({ id: 'linha-2', cabecas: 10, pesoMedioKg: 200, pesoDia: '2026-12-01' });
    expect(juntarLinhas([vazia], [nova])[0]).toMatchObject({
      cabecas: 10,
      pesoMedioKg: 200,
      pesoDia: '2026-12-01',
    });
  });

  it('zera o peso quando falta peso ou dia em uma das linhas', () => {
    const semDia = linha({ cabecas: 10, pesoMedioKg: 100, pesoDia: null });
    const comDia = linha({ id: 'linha-2', cabecas: 10, pesoMedioKg: 200, pesoDia: '2026-12-01' });
    expect(juntarLinhas([semDia], [comDia])[0]).toMatchObject({ pesoMedioKg: null, pesoDia: null });
    const comDia2 = linha({ cabecas: 10, pesoMedioKg: 100, pesoDia: '2026-12-01' });
    const semDia2 = linha({ id: 'linha-2', cabecas: 10, pesoMedioKg: 200, pesoDia: null });
    expect(juntarLinhas([comDia2], [semDia2])[0]).toMatchObject({ pesoMedioKg: null, pesoDia: null });
  });

  it('marca o peso como estimado quando qualquer linha foi estimada', () => {
    const estimada = linha({ cabecas: 10, pesoMedioKg: 100, pesoDia: '2026-12-01', pesoEstimado: true });
    const medida = linha({ id: 'linha-2', cabecas: 10, pesoMedioKg: 200, pesoDia: '2026-12-01' });
    expect(juntarLinhas([estimada], [medida])[0]).toMatchObject({ pesoEstimado: true });
  });
});

describe('D-334 · tirar linhas valida a lista, a linha, as cabeças e o saldo', () => {
  it('recusa lista vazia, linha desconhecida, cabeças inválidas e acima do lote', () => {
    const alvo = lote(linha({ cabecas: 10 }));
    const codigo = (linhas: ReadonlyArray<{ composicaoId: string; cabecas: number }>) => {
      const tirado = tirarLinhas(alvo, linhas);
      return tirado.ok ? 'aceito' : tirado.erro.codigo;
    };
    expect(codigo([])).toBe('sem_itens');
    expect(codigo([{ composicaoId: 'x', cabecas: 1 }])).toBe('linha_nao_encontrada');
    expect(codigo([{ composicaoId: 'linha-1', cabecas: 0 }])).toBe('cabecas_invalidas');
    expect(codigo([{ composicaoId: 'linha-1', cabecas: 11 }])).toBe('cabecas_acima_do_lote');
  });

  it('tira só da linha escolhida e mantém as demais', () => {
    const primeira = linha({ id: 'linha-1', cabecas: 10 });
    const segunda = linha({ id: 'linha-2', cabecas: 20 });
    const tirado = tirarLinhas(lote(primeira, segunda), [{ composicaoId: 'linha-2', cabecas: 5 }]);
    expect(tirado).toMatchObject({ ok: true, valor: { composicao: [{ cabecas: 10 }, { cabecas: 15 }] } });
  });
});

describe('D-308 · baixar insumo valida insumo, quantidade e saldo', () => {
  it('recusa insumo desconhecido, quantidade zero e saldo insuficiente', () => {
    const pacote = pacoteDoCampoDeTeste();
    const codigo = (item: { insumoId: string; quilos: number }) => {
      const baixado = baixarInsumo(pacote, item);
      return baixado.ok ? 'aceito' : baixado.erro.codigo;
    };
    expect(codigo({ insumoId: 'x', quilos: 1 })).toBe('insumo_nao_encontrado');
    expect(codigo({ insumoId: I.sal, quilos: 0 })).toBe('quantidade_invalida');
    expect(codigo({ insumoId: I.sal, quilos: 301 })).toBe('saldo_insuficiente');
  });
});
