import { describe, expect, it } from 'vitest';
import { instanteDeTeste } from '@central/dominio/testes';
import { criarRelogioEmMemoria } from '../../testes/emMemoria.ts';
import {
  criarArquivoDeEntregasEmMemoria,
  criarGeradorDeIdEmMemoria,
  criarGeradorDoPdfEmMemoria,
  criarLeitorDaVersaoParaEntregaEmMemoria,
} from '../../testes/entregaEmMemoria.ts';
import { VERSAO_DA_LOTACAO_PUBLICADA } from '../../testes/entregaExemplo.ts';
import {
  CONSULTOR_DE_OUTRA_FAZENDA,
  CONSULTOR_RESPONSAVEL,
  CONSULTOR_SECUNDARIO,
  FAZENDA_EXEMPLO,
} from '../../testes/fazendaExemplo.ts';
import type { ModoDaEntrega } from '../entrega.ts';
import { criarEntregarDocumento } from './entregarDocumento.ts';

const AGORA = instanteDeTeste('2026-12-01T18:32:00Z');
const ID_DA_ENTREGA = '0190f3a2-7c4e-7a10-9b1d-00000000e001';
const CHAVE = { fazendaId: FAZENDA_EXEMPLO.id, tipo: 'carga_suporte', ano: null } as const;

function montarCenario() {
  const pdf = criarGeradorDoPdfEmMemoria();
  const arquivo = criarArquivoDeEntregasEmMemoria();
  const entregarDocumento = criarEntregarDocumento({
    versoes: criarLeitorDaVersaoParaEntregaEmMemoria([
      { chave: { ...CHAVE, numero: 2 }, lida: { situacao: 'publicada', versao: VERSAO_DA_LOTACAO_PUBLICADA } },
      { chave: { ...CHAVE, numero: 3 }, lida: { situacao: 'nao_publicada' } },
    ]),
    pdf,
    arquivo,
    relogio: criarRelogioEmMemoria(AGORA),
    ids: criarGeradorDeIdEmMemoria([ID_DA_ENTREGA]),
  });
  return { entregarDocumento, pdf, arquivo };
}

function pedido(numero: number, modo: ModoDaEntrega, usuario = CONSULTOR_RESPONSAVEL) {
  return { usuario, documento: { ...CHAVE, numero }, modo, comentario: 'Conferir a Mata 2 na visita.' };
}

describe('D-724 · T-293 · PDF de entrega só de versão publicada', () => {
  it('recusa gerar o PDF de um rascunho, nem como prévia', async () => {
    const { entregarDocumento, pdf, arquivo } = montarCenario();

    const previa = await entregarDocumento(pedido(3, 'previa'));
    const entrega = await entregarDocumento(pedido(3, 'entrega'));

    expect(previa).toEqual({ ok: false, erro: { codigo: 'versao_nao_publicada', numero: 3 } });
    expect(entrega).toEqual({ ok: false, erro: { codigo: 'versao_nao_publicada', numero: 3 } });
    expect(pdf.relatorios).toHaveLength(0);
    expect(arquivo.registradas).toHaveLength(0);
  });

  it('recusa uma versão que não existe', async () => {
    const { entregarDocumento } = montarCenario();

    expect(await entregarDocumento(pedido(9, 'previa'))).toEqual({
      ok: false,
      erro: { codigo: 'versao_inexistente', numero: 9 },
    });
  });

  it('a prévia gera o PDF da versão publicada sem guardar arquivo nem registrar entrega', async () => {
    const { entregarDocumento, pdf, arquivo } = montarCenario();

    const previa = await entregarDocumento(pedido(2, 'previa', CONSULTOR_SECUNDARIO));

    expect(previa.ok && previa.valor.modo).toBe('previa');
    expect(pdf.relatorios).toEqual([
      { versao: VERSAO_DA_LOTACAO_PUBLICADA, geradoEm: AGORA, comentario: 'Conferir a Mata 2 na visita.' },
    ]);
    expect(arquivo.registradas).toHaveLength(0);
  });
});

describe('D-172 · D-175 · entrega guarda o PDF e registra quem entregou', () => {
  it('registra a entrega da versão publicada com o autor, a hora e o arquivo gerado', async () => {
    const { entregarDocumento, arquivo } = montarCenario();

    const entregue = await entregarDocumento(pedido(2, 'entrega'));

    expect(entregue.ok).toBe(true);
    expect(arquivo.registradas.map(({ entrega }) => entrega)).toEqual([
      {
        id: ID_DA_ENTREGA,
        fazendaId: FAZENDA_EXEMPLO.id,
        documentoVersaoId: VERSAO_DA_LOTACAO_PUBLICADA.id,
        entreguePor: CONSULTOR_RESPONSAVEL.id,
        entregueEm: AGORA,
        comentario: 'Conferir a Mata 2 na visita.',
        arquivo: {
          caminho: `${FAZENDA_EXEMPLO.id}/${ID_DA_ENTREGA}.pdf`,
          sha256: '0'.repeat(64),
          bytes: arquivo.registradas[0]?.pdf.length,
        },
      },
    ]);
  });
});

describe('D-714 · D-302 · quem pode ver a prévia e entregar', () => {
  it('o consultor secundário vê a prévia, mas só o responsável entrega', async () => {
    const { entregarDocumento, arquivo } = montarCenario();

    const entregue = await entregarDocumento(pedido(2, 'entrega', CONSULTOR_SECUNDARIO));

    expect(entregue.ok ? undefined : entregue.erro.codigo).toBe('acao_fora_do_perfil');
    expect(arquivo.registradas).toHaveLength(0);
  });

  it('quem não tem vínculo com a fazenda não vê nem a prévia', async () => {
    const { entregarDocumento, pdf } = montarCenario();

    const previa = await entregarDocumento(pedido(2, 'previa', CONSULTOR_DE_OUTRA_FAZENDA));

    expect(previa.ok ? undefined : previa.erro.codigo).toBe('sem_vinculo_com_a_fazenda');
    expect(pdf.relatorios).toHaveLength(0);
  });
});
