import { describe, expect, it } from 'vitest';
import type { UsuarioParaAutorizar } from '@central/dominio';
import { instanteDeTeste } from '@central/dominio/testes';
import { criarRelogioEmMemoria } from '../../testes/emMemoria.ts';
import { criarGeradorDeIdsFixosEmMemoria } from '../../testes/entregaEmMemoria.ts';
import {
  CONSULTOR_DE_OUTRA_FAZENDA,
  CONSULTOR_RESPONSAVEL,
  CONSULTOR_SECUNDARIO,
  FAZENDA_EXEMPLO,
} from '../../testes/fazendaExemplo.ts';
import {
  criarArquivoDosRelatoriosEmMemoria,
  criarGeradorDoPdfDoRelatorioEmMemoria,
  criarLeitorDaVisitaParaEntregaEmMemoria,
  VISITA_CONCLUIDA,
} from '../../testes/relatorioDaVisitaEmMemoria.ts';
import { criarEntregarRelatorioDaVisita } from './entregarRelatorioDaVisita.ts';

const DONO_DA_FAZENDA: UsuarioParaAutorizar = {
  id: 'usuario-dono-da-fazenda',
  vinculos: [{ papel: 'dono_cliente', fazendaId: FAZENDA_EXEMPLO.id }],
  equipeMaxima: [],
};
const AGORA = instanteDeTeste('2026-12-05T13:00:00Z');
const VISITA_SEM_CHECKOUT = '0190f3a2-7c4e-7a10-9b1d-00000000b002';
const VISITA_QUE_NAO_EXISTE = '0190f3a2-7c4e-7a10-9b1d-00000000b0ff';
const ENTREGA_1 = '0190f3a2-7c4e-7a10-9b1d-00000000e101';
const ENTREGA_2 = '0190f3a2-7c4e-7a10-9b1d-00000000e102';
const IDS = [
  '0190f3a2-7c4e-7a10-9b1d-00000000d101',
  '0190f3a2-7c4e-7a10-9b1d-00000000d102',
  '0190f3a2-7c4e-7a10-9b1d-00000000d103',
  '0190f3a2-7c4e-7a10-9b1d-00000000d104',
];

function montarCenario() {
  const pdf = criarGeradorDoPdfDoRelatorioEmMemoria();
  const relatorios = criarArquivoDosRelatoriosEmMemoria();
  const entregar = criarEntregarRelatorioDaVisita({
    visitas: criarLeitorDaVisitaParaEntregaEmMemoria([
      {
        chave: { fazendaId: FAZENDA_EXEMPLO.id, visitaId: VISITA_CONCLUIDA.id },
        lida: { situacao: 'concluida', visita: VISITA_CONCLUIDA },
      },
      {
        chave: { fazendaId: FAZENDA_EXEMPLO.id, visitaId: VISITA_SEM_CHECKOUT },
        lida: { situacao: 'sem_checkout' },
      },
    ]),
    pdf,
    relatorios,
    ids: criarGeradorDeIdsFixosEmMemoria(IDS),
    relogio: criarRelogioEmMemoria(AGORA),
  });
  return { entregar, pdf, relatorios };
}

type OpcoesDoPedido = {
  readonly entregaId?: string;
  readonly comentario?: string | null;
  readonly usuario?: UsuarioParaAutorizar;
};

function pedido(visitaId: string, opcoes: OpcoesDoPedido = {}) {
  const usuario = opcoes.usuario ?? CONSULTOR_RESPONSAVEL;
  const comentario = opcoes.comentario === undefined ? 'Conferir o cocho da Mata 2.' : opcoes.comentario;
  const base = { usuario, visita: { fazendaId: FAZENDA_EXEMPLO.id, visitaId }, comentario };
  return opcoes.entregaId === undefined
    ? { ...base, modo: 'previa' as const }
    : { ...base, modo: 'entrega' as const, entregaId: opcoes.entregaId };
}

describe('T-105 · D-317 · relatório da visita vira PDF entregável', () => {
  it('a entrega gera o PDF da visita concluída na versão 1 e registra quem entregou', async () => {
    const { entregar, pdf, relatorios } = montarCenario();

    const entregue = await entregar(pedido(VISITA_CONCLUIDA.id, { entregaId: ENTREGA_1 }));

    expect(entregue.ok && entregue.valor.modo).toBe('entrega');
    expect(pdf.relatorios).toEqual([
      {
        visita: VISITA_CONCLUIDA,
        numero: 1,
        geradoEm: VISITA_CONCLUIDA.checkoutEm,
        comentario: 'Conferir o cocho da Mata 2.',
      },
    ]);
    expect(relatorios.registradas.map(({ entrega }) => entrega)).toEqual([
      expect.objectContaining({
        id: ENTREGA_1,
        fazendaId: FAZENDA_EXEMPLO.id,
        documentoId: IDS[0],
        documentoVersaoId: IDS[1],
        numero: 1,
        entreguePor: CONSULTOR_RESPONSAVEL.id,
        entregueEm: AGORA,
        comentario: 'Conferir o cocho da Mata 2.',
      }),
    ]);
  });

  it('a prévia gera o PDF sem registrar entrega', async () => {
    const { entregar, relatorios } = montarCenario();

    const previa = await entregar(pedido(VISITA_CONCLUIDA.id, { comentario: null, usuario: CONSULTOR_SECUNDARIO }));

    expect(previa.ok && previa.valor.modo).toBe('previa');
    expect(relatorios.registradas).toHaveLength(0);
  });

  it('recusa a visita sem check-out, nem como prévia', async () => {
    const { entregar, pdf, relatorios } = montarCenario();

    const entrega = await entregar(pedido(VISITA_SEM_CHECKOUT, { entregaId: ENTREGA_1 }));
    const previa = await entregar(pedido(VISITA_SEM_CHECKOUT));

    const erro = { ok: false, erro: { codigo: 'visita_sem_checkout', visitaId: VISITA_SEM_CHECKOUT } };
    expect(entrega).toEqual(erro);
    expect(previa).toEqual(erro);
    expect(pdf.relatorios).toHaveLength(0);
    expect(relatorios.registradas).toHaveLength(0);
  });

  it('recusa a visita que não existe', async () => {
    const { entregar } = montarCenario();

    expect(await entregar(pedido(VISITA_QUE_NAO_EXISTE, { entregaId: ENTREGA_1 }))).toEqual({
      ok: false,
      erro: { codigo: 'visita_inexistente', visitaId: VISITA_QUE_NAO_EXISTE },
    });
  });
});

describe('D-173 · ENG-090 · o mesmo relatório não vira outra versão', () => {
  it('repetir a chave devolve a mesma entrega, sem outro registro', async () => {
    const { entregar, relatorios } = montarCenario();

    const primeira = await entregar(pedido(VISITA_CONCLUIDA.id, { entregaId: ENTREGA_1 }));
    const repetida = await entregar(pedido(VISITA_CONCLUIDA.id, { entregaId: ENTREGA_1 }));

    expect(repetida).toEqual(primeira);
    expect(relatorios.registradas).toHaveLength(1);
  });

  it('outra chave com o mesmo conteúdo e o mesmo comentário devolve a última entrega', async () => {
    const { entregar, relatorios } = montarCenario();

    const primeira = await entregar(pedido(VISITA_CONCLUIDA.id, { entregaId: ENTREGA_1 }));
    const outraChave = await entregar(pedido(VISITA_CONCLUIDA.id, { entregaId: ENTREGA_2 }));

    expect(outraChave).toEqual(primeira);
    expect(relatorios.registradas).toHaveLength(1);
  });

  it('outro comentário vira a versão 2 do mesmo documento', async () => {
    const { entregar, relatorios } = montarCenario();

    await entregar(pedido(VISITA_CONCLUIDA.id, { entregaId: ENTREGA_1 }));
    await entregar(pedido(VISITA_CONCLUIDA.id, { entregaId: ENTREGA_2, comentario: 'Agora com a cerca refeita.' }));

    expect(relatorios.registradas.map(({ entrega }) => [entrega.id, entrega.documentoId, entrega.numero])).toEqual([
      [ENTREGA_1, IDS[0], 1],
      [ENTREGA_2, IDS[0], 2],
    ]);
  });
});

describe('D-714 · quem entrega o relatório da visita', () => {
  it('o dono da fazenda não entrega o relatório da visita', async () => {
    const { entregar, relatorios } = montarCenario();

    const entregue = await entregar(pedido(VISITA_CONCLUIDA.id, { entregaId: ENTREGA_1, usuario: DONO_DA_FAZENDA }));

    expect(entregue.ok ? undefined : entregue.erro.codigo).toBe('acao_fora_do_perfil');
    expect(relatorios.registradas).toHaveLength(0);
  });

  it('o consultor de outra fazenda não vê nem a prévia', async () => {
    const { entregar, pdf } = montarCenario();

    const previa = await entregar(pedido(VISITA_CONCLUIDA.id, { usuario: CONSULTOR_DE_OUTRA_FAZENDA }));

    expect(previa.ok ? undefined : previa.erro.codigo).toBe('sem_vinculo_com_a_fazenda');
    expect(pdf.relatorios).toHaveLength(0);
  });
});
