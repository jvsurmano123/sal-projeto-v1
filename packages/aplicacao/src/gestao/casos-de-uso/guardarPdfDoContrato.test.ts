import { falha, sucesso, type Contrato, type UsuarioParaAutorizar } from '@central/dominio';
import { describe, expect, it } from 'vitest';
import { CONTRATO_PDF_MAXIMO_DE_BYTES, type ContratoArquivoRegistrado } from '../arquivoDoContrato.ts';
import { criarGuardarPdfDoContrato, type ContratoArquivoNovo } from './guardarPdfDoContrato.ts';

const CONTRATO: Contrato = {
  id: 'contrato-1',
  clienteId: 'cliente-1',
  versao: 1,
  inicio: '2026-01-15',
  fim: '2027-01-15',
  renovacao: 'manual',
  fazendas: [{ fazendaId: 'f1', frequencia: 'mensal' }],
  mensalidade: 1000,
  situacao: 'vigente',
};

const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);

type Papel = 'gestor_regiao' | 'diretoria' | 'consultor_responsavel';

const quem = (papel: Papel, fazendaId = 'f1'): UsuarioParaAutorizar => ({
  id: papel,
  equipeMaxima: [],
  vinculos: [{ papel, fazendaId }],
});

function montar(guardados: ReadonlyArray<ContratoArquivoRegistrado> = []) {
  const registrados: Array<{ readonly arquivo: ContratoArquivoNovo; readonly pdf: Uint8Array }> = [];
  const guardar = criarGuardarPdfDoContrato({
    contratos: { ler: (id) => Promise.resolve(sucesso(id === CONTRATO.id ? CONTRATO : null)) },
    arquivos: {
      buscar: (id) => Promise.resolve(sucesso(guardados.find((arquivo) => arquivo.id === id) ?? null)),
      registrar: (arquivo, pdf) => {
        registrados.push({ arquivo, pdf });
        return Promise.resolve(
          sucesso({
            ...arquivo,
            caminho: `${arquivo.clienteId}/${arquivo.contratoId}/${arquivo.id}.pdf`,
            sha256: 'a'.repeat(64),
            bytes: pdf.length,
            enviadoEm: '2026-12-10T12:00:00.000Z',
          }),
        );
      },
    },
  });
  return { guardar, registrados };
}

const pedido = (autor: UsuarioParaAutorizar, pdf = PDF) => ({ id: 'arquivo-1', contratoId: CONTRATO.id, pdf, autor });

describe('D-622 · T-304 · PDF assinado do contrato', () => {
  it('o gestor da região guarda o PDF no caminho do cliente e do contrato', async () => {
    const { guardar, registrados } = montar();
    const guardado = await guardar(pedido(quem('gestor_regiao')));
    expect(guardado).toMatchObject({
      ok: true,
      valor: {
        repeticao: 'primeira_vez',
        arquivo: { caminho: 'cliente-1/contrato-1/arquivo-1.pdf', enviadoPor: 'gestor_regiao' },
      },
    });
    expect(registrados).toHaveLength(1);
  });

  it.each([
    ['consultor', quem('consultor_responsavel'), 'acao_fora_do_perfil'],
    ['gestor de outra região', quem('gestor_regiao', 'f2'), 'sem_vinculo_com_a_fazenda'],
  ])('%s é recusado e nada é guardado', async (_nome, autor, codigo) => {
    const { guardar, registrados } = montar();
    expect(await guardar(pedido(autor))).toEqual(falha({ codigo }));
    expect(registrados).toHaveLength(0);
  });

  it('só aceita PDF de verdade e até o limite do bucket', async () => {
    const { guardar, registrados } = montar();
    const diretoria = quem('diretoria');
    expect(await guardar(pedido(diretoria, new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10])))).toEqual(
      falha({ codigo: 'pdf_do_contrato_invalido' }),
    );
    const grande = new Uint8Array(CONTRATO_PDF_MAXIMO_DE_BYTES + 1);
    grande.set(PDF);
    expect(await guardar(pedido(diretoria, grande))).toEqual(falha({ codigo: 'pdf_do_contrato_grande_demais' }));
    expect(registrados).toHaveLength(0);
  });

  it('contrato que não existe é recusado', async () => {
    const { guardar } = montar();
    expect(await guardar({ ...pedido(quem('diretoria')), contratoId: 'outro' })).toEqual(
      falha({ codigo: 'registro_nao_encontrado' }),
    );
  });

  it('ENG-090 · repetir o mesmo arquivo devolve o já guardado; o mesmo id em outro contrato é conflito', async () => {
    const ja: ContratoArquivoRegistrado = {
      id: 'arquivo-1',
      contratoId: CONTRATO.id,
      clienteId: CONTRATO.clienteId,
      caminho: 'cliente-1/contrato-1/arquivo-1.pdf',
      sha256: 'a'.repeat(64),
      bytes: PDF.length,
      enviadoPor: 'diretoria',
      enviadoEm: '2026-12-10T12:00:00.000Z',
    };
    const { guardar, registrados } = montar([ja]);
    expect(await guardar(pedido(quem('diretoria')))).toEqual(sucesso({ arquivo: ja, repeticao: 'ja_guardado' }));
    const outro = montar([{ ...ja, contratoId: 'contrato-2' }]);
    expect(await outro.guardar(pedido(quem('diretoria')))).toEqual(falha({ codigo: 'chave_reutilizada' }));
    expect(registrados).toHaveLength(0);
  });
});
