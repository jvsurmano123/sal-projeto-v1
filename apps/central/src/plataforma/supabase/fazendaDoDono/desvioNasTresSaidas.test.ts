import { animaisDiaDoLoteNaEpoca, calcularDesvioDoLote } from '@central/dominio';
import { CENARIO_DO_REBANHO_DA_EPOCA } from '@central/dominio/testes';
import { describe, expect, it } from 'vitest';
import { abasDaPlanilhaDaRotina } from '../../../funcionalidades/cliente-rotina/componentes/planilhaDoHistoricoDaRotina.ts';
import { abasDaPlanilhaDaFazenda } from '../../../funcionalidades/fazenda-do-dono/componentes/planilhaDoHistoricoDaFazenda.ts';
import type { AbaDaPlanilha } from '../../../funcionalidades/comum/exportacao/planilha.ts';
import { distribuicoesDaRotina } from '../nucleo/distribuicoesDaRotina.ts';
import { distribuicoesDaFazenda } from './distribuicoesDaFazenda.ts';
import type { LinhasDasDistribuicoes } from './linhasDasDistribuicoes.ts';

const CENARIO = CENARIO_DO_REBANHO_DA_EPOCA;
const PESO_DO_SACO_KG = 25;

const LINHAS: LinhasDasDistribuicoes = {
  fuso: 'America/Cuiaba',
  agora: Date.parse('2026-12-01T12:00:00Z'),
  inicio: CENARIO.inicio,
  fim: CENARIO.fim,
  eventos: [
    {
      id: 'e1',
      dia_fato: '2026-11-20',
      registrado_em: '2026-11-20T10:00:00Z',
      autor_id: 'u1',
      situacao: 'aceito',
      payload: {
        loteId: CENARIO.lote.id,
        cochoId: 'c1',
        suplementoId: 's1',
        sacos: CENARIO.entregueKg / PESO_DO_SACO_KG,
        detalhes: { cochoRuim: false, reservatorio: null },
      },
    },
  ],
  eventosDoRebanho: CENARIO.eventos.map((evento) => ({
    id: evento.id,
    tipo: evento.tipo,
    dia_fato: evento.diaFato,
    payload: evento.payload,
  })),
  cochos: [{ id: 'c1', pasto_id: 'p1' }],
  pastos: [{ id: 'p1', nome: 'Pasto 01', retiro_id: 'r1', ativo: true }],
  retiros: [{ id: 'r1', nome: 'Sede' }],
  pesos: [{ suplementoId: 's1', pesoKg: PESO_DO_SACO_KG }],
  lotes: [{ id: CENARIO.lote.id, nome: 'Vacas', situacao: 'ativo', criado_em: CENARIO.lote.criadoEm ?? null }],
  composicoes: [{ lote_id: CENARIO.lote.id, categoria_id: 'k1', cabecas: CENARIO.lote.cabecasAtuais }],
  panPublicados: [{ ano: 2026, versao_publicada_id: 'v1' }],
  panItens: [{ documento_versao_id: 'v1', categoria_id: 'k1', mes: 11, g_cab_dia: CENARIO.metaG }],
  panRebanho: [],
  suplementos: [{ id: 's1', consumo_referencia_g: null }],
  nomes: [{ usuarioId: 'u1', nome: 'Zé Luiz' }],
};

function desvioDa(abas: ReadonlyArray<AbaDaPlanilha>): ReadonlyArray<unknown> {
  return abas.find((aba) => aba.nome === 'Desvios')?.linhas[0]?.slice(2, 9) ?? [];
}

const DESVIO_ESPERADO = ['Vacas', 100, 30, 300, 161, -46.2, '-46.2%'];

describe('E16.2 · D-844 · o mesmo lançamento dá o mesmo desvio nas três saídas', () => {
  it('T-265 e T-411 escrevem o mesmo desvio, e é o número do domínio que o PDF usa', () => {
    const daRotina = desvioDa(abasDaPlanilhaDaRotina(distribuicoesDaRotina(LINHAS)));
    const daFazenda = desvioDa(abasDaPlanilhaDaFazenda(distribuicoesDaFazenda(LINHAS)));
    expect(daRotina).toEqual(DESVIO_ESPERADO);
    expect(daFazenda).toEqual(daRotina);
  });

  it('o PDF da entrega calcula o desvio por calcularDesvioDoLote e chega ao mesmo -46.2%', () => {
    const animaisDia = animaisDiaDoLoteNaEpoca(CENARIO);
    if (!animaisDia.ok) throw new Error('o cenário compartilhado não calculou animais-dia');
    const doPdf = calcularDesvioDoLote({
      metaG: CENARIO.metaG,
      animaisDia: animaisDia.valor,
      entregueKg: CENARIO.entregueKg,
    });
    expect(doPdf?.esperadoG).toBe(300);
    expect(doPdf?.realizadoG).toBe(161.29032258064515);
    expect(doPdf?.desvio.percentual).toBe(-46.2);
    expect(doPdf?.desvio.texto).toBe('-46.2%');
  });
});
