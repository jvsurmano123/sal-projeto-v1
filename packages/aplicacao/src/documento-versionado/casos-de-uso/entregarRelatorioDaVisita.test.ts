import { describe, expect, it } from 'vitest';
import { marcaDaConferencia, montarRelatorio, type RelatorioLido, type UsuarioParaAutorizar } from '@central/dominio';
import { instanteDeTeste } from '@central/dominio/testes';
import { criarRelogioEmMemoria } from '../../testes/emMemoria.ts';
import { criarGeradorDeIdsFixosEmMemoria } from '../../testes/entregaEmMemoria.ts';
import {
  CONSULTOR_DE_OUTRA_FAZENDA,
  CONSULTOR_RESPONSAVEL,
  CONSULTOR_SECUNDARIO,
  FAZENDA_EXEMPLO,
} from '../../testes/fazendaExemplo.ts';
import type { FotoAberta } from '../entrega.ts';
import {
  criarArquivoDosRelatoriosMontadosEmMemoria,
  criarFotosEmMemoria,
  criarGeradorDoRelatorioMontadoEmMemoria,
  entregasCongeladas,
  FAZENDA_DO_TESTE,
  fotoDeTeste,
  itemDeTeste,
  jpegDeTeste,
  lidoDeTeste,
  VISITA,
  VISITA_ID,
} from '../testes/relatorioMontadoDeTeste.ts';
import { criarEntregarRelatorioDaVisita, MAXIMO_DE_BYTES_DO_RELATORIO } from './entregarRelatorioDaVisita.ts';

function comPapel(papel: 'dono_cliente' | 'gestor_regiao'): UsuarioParaAutorizar {
  return { id: `usuario-${papel}`, vinculos: [{ papel, fazendaId: FAZENDA_EXEMPLO.id }], equipeMaxima: [] };
}
const AGORA = instanteDeTeste('2026-12-05T13:00:00Z');
const ENTREGA_1 = '0190f3a2-7c4e-7a10-9b1d-00000000e101';
const ENTREGA_2 = '0190f3a2-7c4e-7a10-9b1d-00000000e102';
const IDS = ['id-1', 'id-2', 'id-3', 'id-4'];

type Cenario = {
  readonly lido?: RelatorioLido | undefined;
  readonly fotos?: ReadonlyArray<FotoAberta>;
  readonly bytesDoPdf?: number;
  readonly conflito?: 'com_conflito';
};

function montarCenario({ lido = lidoDeTeste(), fotos = [], bytesDoPdf = 8, conflito }: Cenario = {}) {
  const pdf = criarGeradorDoRelatorioMontadoEmMemoria(bytesDoPdf);
  const relatorios = criarArquivoDosRelatoriosMontadosEmMemoria(conflito);
  const atual = { lido };
  const entregar = criarEntregarRelatorioDaVisita({
    fontes: {
      lerFontes: () => {
        const entregas = [...atual.lido.entregas, ...entregasCongeladas(relatorios.registradas)];
        return Promise.resolve({ lido: { ...atual.lido, entregas }, fazenda: FAZENDA_DO_TESTE });
      },
    },
    fotos: criarFotosEmMemoria(fotos),
    pdf,
    relatorios,
    ids: criarGeradorDeIdsFixosEmMemoria(IDS),
    relogio: criarRelogioEmMemoria(AGORA),
  });
  return { entregar, pdf, relatorios, atual };
}

type Opcoes = {
  readonly entregaId?: string;
  readonly comentario?: string | null;
  readonly usuario?: UsuarioParaAutorizar;
  readonly fazendaId?: string;
  readonly conferido?: string;
};

function pedido({
  entregaId,
  comentario = null,
  usuario = CONSULTOR_RESPONSAVEL,
  fazendaId = FAZENDA_EXEMPLO.id,
  conferido,
}: Opcoes = {}) {
  const base = { usuario, visita: { fazendaId, visitaId: VISITA_ID }, comentario };
  return entregaId === undefined
    ? { ...base, modo: 'previa' as const }
    : { ...base, modo: 'entrega' as const, entregaId, ...(conferido === undefined ? {} : { conferido }) };
}

function codigo(resposta: Awaited<ReturnType<ReturnType<typeof montarCenario>['entregar']>>) {
  return resposta.ok ? undefined : resposta.erro.codigo;
}

describe('SAA-267 · relatório da visita vira PDF entregável', () => {
  it('a entrega gera a versão 1 e congela resumo, combinados e marca', async () => {
    const { entregar, pdf, relatorios } = montarCenario();

    const entregue = await entregar(pedido({ entregaId: ENTREGA_1, comentario: 'Conferir o cocho.' }));

    expect(entregue.ok && entregue.valor.modo).toBe('entrega');
    expect(pdf.relatorios).toMatchObject([
      {
        numero: 1,
        geradoEm: AGORA,
        concluidaEm: instanteDeTeste('2026-12-04T19:45:00Z'),
        comentario: 'Conferir o cocho.',
        relatorio: { resumo: 'Rever a cerca.', consultor: 'Consultora de Teste' },
      },
    ]);
    expect(relatorios.registradas).toMatchObject([
      {
        id: ENTREGA_1,
        fazendaId: FAZENDA_EXEMPLO.id,
        visitaId: VISITA_ID,
        documentoId: 'id-1',
        documentoVersaoId: 'id-2',
        numero: 1,
        entreguePor: CONSULTOR_RESPONSAVEL.id,
        entregueEm: AGORA,
        relatorio: { dia: '2026-12-04', resumo: 'Rever a cerca.', combinamos: [] },
      },
    ]);
  });

  it('a prévia desenha o mesmo relatório da entrega, sem registrar nada', async () => {
    const { entregar, pdf, relatorios } = montarCenario();

    const previa = await entregar(pedido({ usuario: CONSULTOR_SECUNDARIO }));
    expect(previa.ok && previa.valor.modo).toBe('previa');
    expect(relatorios.registradas).toHaveLength(0);

    await entregar(pedido({ entregaId: ENTREGA_1 }));
    expect(pdf.relatorios[1]).toEqual(pdf.relatorios[0]);
  });

  it('recusa a visita sem check-out, nem como prévia', async () => {
    const visita = { ...VISITA, situacao: 'em_andamento' as const, checkoutEm: null };
    const { entregar, pdf } = montarCenario({ lido: lidoDeTeste({ visita }) });

    const erro = { ok: false, erro: { codigo: 'visita_sem_checkout', visitaId: VISITA_ID } };
    expect(await entregar(pedido({ entregaId: ENTREGA_1 }))).toEqual(erro);
    expect(await entregar(pedido())).toEqual(erro);
    expect(pdf.relatorios).toHaveLength(0);
  });

  it('a visita de outra fazenda é tratada como inexistente', async () => {
    const { entregar } = montarCenario({ lido: lidoDeTeste({ visita: { ...VISITA, fazendaId: 'outra' } }) });

    expect(codigo(await entregar(pedido({ entregaId: ENTREGA_1 })))).toBe('visita_inexistente');
  });

  it('sem resumo a prévia sai e a entrega é recusada', async () => {
    const { entregar, relatorios } = montarCenario({ lido: lidoDeTeste({ visita: { ...VISITA, relatorio: ' ' } }) });

    expect((await entregar(pedido())).ok).toBe(true);
    expect(codigo(await entregar(pedido({ entregaId: ENTREGA_1 })))).toBe('resumo_obrigatorio');
    expect(relatorios.registradas).toHaveLength(0);
  });
});

describe('SAA-267 · quem entrega e quem só vê a prévia', () => {
  it('o consultor secundário vê a prévia e não entrega', async () => {
    const { entregar } = montarCenario();

    expect((await entregar(pedido({ usuario: CONSULTOR_SECUNDARIO }))).ok).toBe(true);
    expect(codigo(await entregar(pedido({ usuario: CONSULTOR_SECUNDARIO, entregaId: ENTREGA_1 })))).toBe(
      'acao_fora_do_perfil',
    );
  });

  it('o gestor da região entrega', async () => {
    const { entregar } = montarCenario();

    expect((await entregar(pedido({ usuario: comPapel('gestor_regiao'), entregaId: ENTREGA_1 }))).ok).toBe(true);
  });

  it('o dono não entrega e o consultor de outra fazenda não vê nem a prévia', async () => {
    const { entregar, pdf } = montarCenario();

    expect(codigo(await entregar(pedido({ usuario: comPapel('dono_cliente'), entregaId: ENTREGA_1 })))).toBe(
      'acao_fora_do_perfil',
    );
    expect(codigo(await entregar(pedido({ usuario: CONSULTOR_DE_OUTRA_FAZENDA })))).toBe('sem_vinculo_com_a_fazenda');
    expect(pdf.relatorios).toHaveLength(0);
  });
});

describe('SAA-267 · o mesmo relatório não vira outra versão', () => {
  it('repetir a chave devolve a mesma entrega, mesmo se o relatório mudou depois', async () => {
    const { entregar, relatorios, atual } = montarCenario();

    const primeira = await entregar(pedido({ entregaId: ENTREGA_1 }));
    atual.lido = lidoDeTeste({ visita: { ...VISITA, relatorio: 'Outro texto.' } });

    expect(await entregar(pedido({ entregaId: ENTREGA_1 }))).toEqual(primeira);
    expect(relatorios.registradas).toHaveLength(1);
  });

  it('outra chave com o mesmo conteúdo devolve a última entrega sem gerar outro PDF', async () => {
    const { entregar, pdf, relatorios } = montarCenario();

    const primeira = await entregar(pedido({ entregaId: ENTREGA_1 }));

    expect(await entregar(pedido({ entregaId: ENTREGA_2 }))).toEqual(primeira);
    expect(pdf.relatorios).toHaveLength(1);
    expect(relatorios.registradas).toHaveLength(1);
  });

  it.each([
    ['uma observação nova do celular', { visita: { ...VISITA, relatorio: 'Rever a cerca.\nFalta sal.' } }, null],
    ['uma foto que chegou depois', { fotos: [fotoDeTeste('f1')] }, null],
    ['outro comentário', {}, 'Cerca refeita.'],
  ])('%s vira a versão 2 do mesmo documento', async (_nome, troca, comentario) => {
    const fotos = [{ id: 'f1', jpeg: jpegDeTeste(1200, 900), origem: 'reduzida' as const }];
    const { entregar, relatorios, atual } = montarCenario({ fotos });

    await entregar(pedido({ entregaId: ENTREGA_1 }));
    atual.lido = lidoDeTeste(troca);
    await entregar(pedido({ entregaId: ENTREGA_2, comentario }));

    expect(relatorios.registradas.map(({ id, documentoId, numero }) => [id, documentoId, numero])).toEqual([
      [ENTREGA_1, 'id-1', 1],
      [ENTREGA_2, 'id-1', 2],
    ]);
  });

  it('outra entrega no meio do caminho volta como registro desatualizado', async () => {
    const { entregar } = montarCenario({ conflito: 'com_conflito' });

    expect(codigo(await entregar(pedido({ entregaId: ENTREGA_1 })))).toBe('registro_desatualizado');
  });
});

describe('SAA-267 · o cliente recebe o que o consultor conferiu', () => {
  const fotos = [{ id: 'f1', jpeg: jpegDeTeste(1200, 900), origem: 'reduzida' as const }];
  const conferido = marcaDaConferencia(montarRelatorio({ ...lidoDeTeste().fontes, hoje: '2026-12-04' }));

  it('entrega quando nada mudou, mesmo que o dia tenha virado', async () => {
    const { entregar, relatorios } = montarCenario();

    expect((await entregar(pedido({ entregaId: ENTREGA_1, conferido }))).ok).toBe(true);
    expect(relatorios.registradas).toHaveLength(1);
  });

  it.each([
    ['uma observação', { visita: { ...VISITA, relatorio: 'Rever a cerca.\nFalta sal.' } }],
    ['uma foto', { fotos: [fotoDeTeste('f1')] }],
  ])('%s que chega com a confirmação aberta pede nova conferência', async (_nome, troca) => {
    const { entregar, relatorios, atual } = montarCenario({ fotos });
    atual.lido = lidoDeTeste(troca);

    expect(codigo(await entregar(pedido({ entregaId: ENTREGA_1, conferido })))).toBe('relatorio_mudou');
    expect(relatorios.registradas).toHaveLength(0);
  });

  it('repetir a chave de uma entrega já feita devolve a mesma, mesmo que o relatório tenha mudado', async () => {
    const { entregar, relatorios, atual } = montarCenario({ fotos });
    const primeira = await entregar(pedido({ entregaId: ENTREGA_1, conferido }));
    atual.lido = lidoDeTeste({ fotos: [fotoDeTeste('f1')] });

    expect(await entregar(pedido({ entregaId: ENTREGA_1, conferido }))).toEqual(primeira);
    expect(relatorios.registradas).toHaveLength(1);
  });
});

describe('SAA-267 · as fotos do relatório', () => {
  const roteiro = [itemDeTeste('limpo'), itemDeTeste('espaco', { resposta: 'ok' })];
  const comFotos = lidoDeTeste({
    visita: { ...VISITA, roteiro },
    fotos: [
      fotoDeTeste('problema'),
      fotoDeTeste('ok', { itemId: 'espaco' }),
      fotoDeTeste('painel', { tipoDoEvento: 'odometro_inicial', itemId: null }),
    ],
  });
  const reduzida = { id: 'problema', jpeg: jpegDeTeste(1200, 900), origem: 'reduzida' as const };

  it('só vai a foto do item com problema; a do painel nunca entra', async () => {
    const { entregar, pdf } = montarCenario({ lido: comFotos, fotos: [reduzida] });

    await entregar(pedido());

    expect(pdf.relatorios[0]?.fotos.map(({ id }) => id)).toEqual(['problema']);
  });

  it.each([
    ['ausente', []],
    ['ilegível', [{ ...reduzida, jpeg: new Uint8Array([1, 2, 3]) }]],
  ])('a foto %s recusa o relatório em vez de sumir calada', async (_nome, fotos) => {
    const { entregar, relatorios } = montarCenario({ lido: comFotos, fotos });

    expect(await entregar(pedido({ entregaId: ENTREGA_1 }))).toEqual({
      ok: false,
      erro: { codigo: 'foto_indisponivel', campo: 'problema' },
    });
    expect(relatorios.registradas).toHaveLength(0);
  });

  it('com foto original e PDF acima de 10 MB pede a redução', async () => {
    const fotos = [{ ...reduzida, origem: 'original' as const }];
    const grande = montarCenario({ lido: comFotos, fotos, bytesDoPdf: MAXIMO_DE_BYTES_DO_RELATORIO + 1 });
    const cabe = montarCenario({ lido: comFotos, fotos, bytesDoPdf: MAXIMO_DE_BYTES_DO_RELATORIO });

    expect(codigo(await grande.entregar(pedido()))).toBe('fotos_sem_reducao');
    expect((await cabe.entregar(pedido())).ok).toBe(true);
  });

  it('com todas as fotos reduzidas e PDF acima de 10 MB diz que ficou grande, antes de guardar', async () => {
    const bytesDoPdf = MAXIMO_DE_BYTES_DO_RELATORIO + 1;
    const { entregar, relatorios } = montarCenario({ lido: comFotos, fotos: [reduzida], bytesDoPdf });

    expect(codigo(await entregar(pedido()))).toBe('relatorio_grande_demais');
    expect(codigo(await entregar(pedido({ entregaId: ENTREGA_1 })))).toBe('relatorio_grande_demais');
    expect(relatorios.registradas).toHaveLength(0);
  });
});
