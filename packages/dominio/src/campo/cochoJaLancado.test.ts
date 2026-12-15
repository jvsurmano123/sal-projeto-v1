import { describe, expect, it } from 'vitest';
import {
  HOJE_NO_CAMPO,
  IDS_DO_CAMPO as I,
  lancamentoDeTeste,
  pacoteDoCampoDeTeste,
  usuarioDoCampo,
} from '../testes/index.ts';
import { aplicarLancamento } from './aplicarLancamento.ts';
import { cochoJaLancadoNoDia, distribuicoesDoCochoNoDia } from './cochoJaLancado.ts';
import { fotoDoAparelho, type LancamentoNaFila } from './fotoDoAparelho.ts';
import type { LancamentoDoCampo, PayloadsDoCampo } from './lancamento.ts';
import type { EventoDoPacote, PacoteDoCampo } from './pacoteDoCampo.ts';
import { autorizarLancamento } from './permissaoDoLancamento.ts';

const JOAO = '00000000-0000-4000-8952-000000000001';
const ANTERIOR = '00000000-0000-4000-8952-000000000002';

const DISTRIBUICAO: PayloadsDoCampo['distribuicao'] = {
  cochoId: I.cochoBuriti,
  loteId: I.loteGarrotes,
  suplementoId: I.mineral,
  sacos: 9,
  instrucaoSacos: 1,
  modo: 'hoje',
  detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
};

function evento(mudancas: Partial<EventoDoPacote> = {}): EventoDoPacote {
  return {
    id: ANTERIOR,
    tipo: 'distribuicao',
    diaFato: HOJE_NO_CAMPO,
    registradoEm: '2026-12-03T11:12:00.000Z',
    autorId: JOAO,
    situacao: 'aceito',
    payload: { ...DISTRIBUICAO },
    ...mudancas,
  };
}

function pacoteComAnterior(eventos: ReadonlyArray<EventoDoPacote> = [evento()]): PacoteDoCampo {
  return pacoteDoCampoDeTeste({ eventos, pessoas: [{ usuarioId: JOAO, nome: 'João' }] });
}

function correcao(sacos: number, mudancas: Partial<PayloadsDoCampo['distribuicao']> = {}): LancamentoDoCampo {
  return lancamentoDeTeste(
    { tipo: 'distribuicao', payload: { ...DISTRIBUICAO, sacos, corrigeLancamentoId: ANTERIOR, ...mudancas } },
    { registradoEm: '2026-12-03T13:00:00.000Z' },
  );
}

function naFila(lancamento: LancamentoDoCampo, autorId: string = I.usuario): LancamentoNaFila {
  return { lancamento, autorId, hoje: HOJE_NO_CAMPO, decisao: 'pode', situacao: 'aguardando_envio' };
}

function sacosProntos(pacote: PacoteDoCampo): number | null | undefined {
  return pacote.suplementos.find(({ id }) => id === I.mineral)?.sacos;
}

function erroDe(pacote: PacoteDoCampo, lancamento: LancamentoDoCampo): string {
  const aplicado = aplicarLancamento(pacote, lancamento, HOJE_NO_CAMPO);
  return aplicado.ok ? 'aceito' : aplicado.erro.codigo;
}

describe('D-952 · cocho já lançado no dia · a consulta', () => {
  it('devolve a quantidade, a hora e o autor do que o cocho já recebeu hoje', () => {
    expect(distribuicoesDoCochoNoDia(pacoteComAnterior(), I.cochoBuriti, HOJE_NO_CAMPO)).toEqual([
      {
        id: ANTERIOR,
        sacos: 9,
        registradoEm: '2026-12-03T11:12:00.000Z',
        autorId: JOAO,
        situacao: 'aceito',
        suplementoId: I.mineral,
      },
    ]);
  });

  it('ignora o recusado, o anulado, outro dia e outro cocho, e ordena pela hora', () => {
    const pacote = pacoteComAnterior([
      evento({ id: 'b', registradoEm: '2026-12-03T15:00:00.000Z' }),
      evento({ id: 'a', registradoEm: '2026-12-03T10:00:00.000Z', situacao: 'em_revisao' }),
      evento({ id: 'rejeitado', situacao: 'rejeitado' }),
      evento({ id: 'anulado', situacao: 'anulado' }),
      evento({ id: 'ontem', diaFato: '2026-12-02' }),
      evento({ id: 'outro', payload: { ...DISTRIBUICAO, cochoId: 'outro-cocho' } }),
    ]);
    expect(distribuicoesDoCochoNoDia(pacote, I.cochoBuriti, HOJE_NO_CAMPO).map(({ id }) => id)).toEqual(['a', 'b']);
  });

  it('aplica a correção que ainda está na fila do aparelho e não a soma como outra distribuição', () => {
    const foto = fotoDoAparelho(pacoteComAnterior(), [naFila(correcao(7), JOAO)]);
    expect(distribuicoesDoCochoNoDia(foto, I.cochoBuriti, HOJE_NO_CAMPO)).toMatchObject([{ id: ANTERIOR, sacos: 7 }]);
    expect(foto.eventos).toHaveLength(1);
    expect(sacosProntos(foto)).toBe(14);
  });

  it('a correção que já veio no pacote não volta a ser aplicada pela fila', () => {
    const corrigido = pacoteComAnterior([evento({ payload: { ...DISTRIBUICAO, sacos: 7 } })]);
    const item = naFila(correcao(7), JOAO);
    const comAMarca = { ...corrigido, eventos: [evento({ correcoes: [item.lancamento.id] })] };
    expect(fotoDoAparelho(comAMarca, [item])).toBe(comAMarca);
  });

  it('a primeira e a segunda distribuição, as duas lançadas no aparelho, entram em ordem', () => {
    const primeira = lancamentoDeTeste({ tipo: 'distribuicao', payload: { ...DISTRIBUICAO, sacos: 2 } });
    const segunda = lancamentoDeTeste(
      { tipo: 'distribuicao', payload: { ...DISTRIBUICAO, sacos: 3 } },
      { registradoEm: '2026-12-03T14:00:00.000Z' },
    );
    const foto = fotoDoAparelho(pacoteDoCampoDeTeste(), [naFila(primeira), naFila(segunda)]);
    expect(distribuicoesDoCochoNoDia(foto, I.cochoBuriti, HOJE_NO_CAMPO).map(({ sacos }) => sacos)).toEqual([2, 3]);
    expect(sacosProntos(foto)).toBe(7);
  });
});

describe('D-952 · cocho já lançado no dia · corrigir a anterior', () => {
  it('a correção mexe nos sacos prontos só pela diferença', () => {
    const menos = aplicarLancamento(pacoteComAnterior(), correcao(7), HOJE_NO_CAMPO);
    const mais = aplicarLancamento(pacoteComAnterior(), correcao(11), HOJE_NO_CAMPO);
    expect(menos.ok && sacosProntos(menos.valor)).toBe(14);
    expect(mais.ok && sacosProntos(mais.valor)).toBe(10);
  });

  it('recusa quando o anterior não existe, foi rejeitado ou foi anulado', () => {
    expect(erroDe(pacoteDoCampoDeTeste(), correcao(7))).toBe('lancamento_anterior_nao_encontrado');
    expect(erroDe(pacoteComAnterior([evento({ situacao: 'rejeitado' })]), correcao(7))).toBe(
      'lancamento_anterior_nao_encontrado',
    );
    expect(erroDe(pacoteComAnterior([evento({ situacao: 'anulado' })]), correcao(7))).toBe(
      'lancamento_anterior_nao_encontrado',
    );
  });

  it('recusa quando o anterior é de outro dia, outro cocho, outro tipo, está em revisão ou já é uma correção', () => {
    const casos: ReadonlyArray<Partial<EventoDoPacote>> = [
      { diaFato: '2026-12-02' },
      { payload: { ...DISTRIBUICAO, cochoId: 'outro-cocho' } },
      { payload: { ...DISTRIBUICAO, suplementoId: I.semPeso } },
      { tipo: 'batida' },
      { situacao: 'em_revisao' },
      { payload: { ...DISTRIBUICAO, corrigeLancamentoId: 'outro' } },
    ];
    for (const mudancas of casos) {
      expect(erroDe(pacoteComAnterior([evento(mudancas)]), correcao(7))).toBe('lancamento_anterior_diferente');
    }
  });

  it('duas correções seguidas do mesmo original deixam o saldo de sacos prontos pela última quantidade', () => {
    const segunda = lancamentoDeTeste(
      { tipo: 'distribuicao', payload: { ...DISTRIBUICAO, sacos: 10, corrigeLancamentoId: ANTERIOR } },
      { registradoEm: '2026-12-03T14:00:00.000Z' },
    );
    const foto = fotoDoAparelho(pacoteComAnterior(), [naFila(correcao(7), JOAO), naFila(segunda, JOAO)]);
    expect(distribuicoesDoCochoNoDia(foto, I.cochoBuriti, HOJE_NO_CAMPO)).toMatchObject([{ id: ANTERIOR, sacos: 10 }]);
    expect(foto.eventos).toHaveLength(1);
    expect(foto.eventos[0]?.correcoes).toHaveLength(2);
    expect(sacosProntos(foto)).toBe(11);
  });

  it('a correção aceita substitui a quantidade do anterior no histórico', () => {
    const foto = fotoDoAparelho(pacoteComAnterior(), [naFila(correcao(7), JOAO)]);
    expect(foto.eventos[0]?.payload).not.toHaveProperty('corrigeLancamentoId');
    expect(foto.eventos[0]?.correcoes).toHaveLength(1);
  });
});

describe('D-952 · cocho já lançado no dia · quem pode corrigir', () => {
  function decisao(perfil: 'capataz' | 'gerente', autorDoAnterior: string): string {
    const pacote = pacoteComAnterior([evento({ autorId: autorDoAnterior })]);
    const autorizado = autorizarLancamento(pacote, correcao(7), usuarioDoCampo(perfil));
    return autorizado.ok ? autorizado.valor : autorizado.erro.codigo;
  }

  it('o capataz corrige o próprio lançamento', () => {
    expect(decisao('capataz', I.usuario)).toBe('pode');
  });

  it('o capataz não corrige o lançamento de outra pessoa', () => {
    expect(decisao('capataz', JOAO)).toBe('evento_de_outra_pessoa');
  });

  it('o gerente corrige o lançamento de outra pessoa', () => {
    expect(decisao('gerente', JOAO)).toBe('pode');
  });

  it('sem o anterior no pacote, a correção não é autorizada', () => {
    const autorizado = autorizarLancamento(pacoteDoCampoDeTeste(), correcao(7), usuarioDoCampo('gerente'));
    expect(autorizado.ok ? null : autorizado.erro.codigo).toBe('lancamento_anterior_nao_encontrado');
  });
});

describe('D-952 · cocho já lançado no dia · o aviso', () => {
  const pedido = (perfil: 'capataz' | 'gerente') => ({
    cochoId: I.cochoBuriti,
    suplementoId: I.mineral,
    dia: HOJE_NO_CAMPO,
    usuario: usuarioDoCampo(perfil),
  });

  it('sem lançamento no dia não há aviso', () => {
    expect(cochoJaLancadoNoDia(pacoteDoCampoDeTeste(), pedido('capataz'))).toBeNull();
  });

  it('mostra o total, o último e quem lançou, e diz por que o capataz não corrige o de outra pessoa', () => {
    const pacote = pacoteComAnterior([evento({ id: 'cedo', registradoEm: '2026-12-03T10:00:00.000Z' }), evento()]);
    expect(cochoJaLancadoNoDia(pacote, pedido('capataz'))).toMatchObject({
      lancamentos: 2,
      totalDeSacos: 18,
      ultimo: { id: ANTERIOR, sacos: 9 },
      quem: { tipo: 'pessoa', nome: 'João' },
      naoPodeCorrigir: 'evento_de_outra_pessoa',
    });
    expect(cochoJaLancadoNoDia(pacote, pedido('gerente'))?.naoPodeCorrigir).toBeNull();
  });

  it('chama de você o próprio lançamento e de outra pessoa quem não tem nome no pacote', () => {
    const meu = pacoteComAnterior([evento({ autorId: I.usuario })]);
    expect(cochoJaLancadoNoDia(meu, pedido('capataz'))).toMatchObject({
      quem: { tipo: 'voce' },
      naoPodeCorrigir: null,
    });
    const semNome = pacoteDoCampoDeTeste({ eventos: [evento()] });
    expect(cochoJaLancadoNoDia(semNome, pedido('gerente'))?.quem).toEqual({ tipo: 'outra_pessoa' });
  });

  it('não deixa corrigir o anterior em revisão nem o de outro suplemento', () => {
    const emRevisao = pacoteComAnterior([evento({ situacao: 'em_revisao' })]);
    expect(cochoJaLancadoNoDia(emRevisao, pedido('gerente'))?.naoPodeCorrigir).toBe('em_revisao');
    const outro = pacoteComAnterior([evento({ payload: { ...DISTRIBUICAO, suplementoId: I.semPeso } })]);
    expect(cochoJaLancadoNoDia(outro, pedido('gerente'))?.naoPodeCorrigir).toBe('outro_suplemento');
  });
});
