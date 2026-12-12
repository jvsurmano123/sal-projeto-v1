import {
  contratoRecusaDeQuemCuida,
  falha,
  sucesso,
  type Contrato,
  type RecusaDoContrato,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { Leitura } from '../../compartilhado/portas.ts';
import { CONTRATO_PDF_MAXIMO_DE_BYTES, type ContratoArquivoRegistrado } from '../arquivoDoContrato.ts';
import type { FalhaDaGravacaoDaGestao, RepositorioDaGestao } from '../portas.ts';

export type ContratoArquivoNovo = {
  readonly id: string;
  readonly contratoId: string;
  readonly clienteId: string;
  readonly enviadoPor: string;
};

export type ArquivoDosContratos = {
  readonly buscar: (id: string) => Leitura<ContratoArquivoRegistrado | null>;
  readonly registrar: (
    arquivo: ContratoArquivoNovo,
    pdf: Uint8Array,
  ) => Promise<Resultado<ContratoArquivoRegistrado, FalhaDaGravacaoDaGestao | PdfDoContratoJaGuardado>>;
};

export type PdfDoContratoJaGuardado = { readonly codigo: 'pdf_do_contrato_ja_guardado' };

export type PedidoDoPdfDoContrato = {
  readonly id: string;
  readonly contratoId: string;
  readonly pdf: Uint8Array;
  readonly autor: UsuarioParaAutorizar;
};

export type PdfDoContratoGuardado = {
  readonly arquivo: ContratoArquivoRegistrado;
  readonly repeticao: 'primeira_vez' | 'ja_guardado';
};

export type ErroDoPdfDoContrato =
  | FalhaDaGravacaoDaGestao
  | RecusaDoContrato
  | { readonly codigo: 'pdf_do_contrato_invalido' }
  | { readonly codigo: 'pdf_do_contrato_grande_demais' }
  | PdfDoContratoJaGuardado;

const ASSINATURA_DO_PDF = new TextEncoder().encode('%PDF-');

type Dependencias = {
  readonly contratos: Pick<RepositorioDaGestao<Contrato>, 'ler'>;
  readonly arquivos: ArquivoDosContratos;
};

type Guardado = Resultado<PdfDoContratoGuardado, ErroDoPdfDoContrato>;

function ehPdf(bytes: Uint8Array): boolean {
  return bytes.length > ASSINATURA_DO_PDF.length && ASSINATURA_DO_PDF.every((byte, posicao) => bytes[posicao] === byte);
}

function erroDoArquivo(pdf: Uint8Array): ErroDoPdfDoContrato | null {
  if (pdf.length > CONTRATO_PDF_MAXIMO_DE_BYTES) return { codigo: 'pdf_do_contrato_grande_demais' };
  return ehPdf(pdf) ? null : { codigo: 'pdf_do_contrato_invalido' };
}

async function contratoDeQuemCuida(
  contratos: Dependencias['contratos'],
  pedido: PedidoDoPdfDoContrato,
): Promise<Resultado<Contrato, ErroDoPdfDoContrato>> {
  const lido = await contratos.ler(pedido.contratoId);
  if (!lido.ok) return lido;
  if (lido.valor === null) return falha({ codigo: 'registro_nao_encontrado' });
  const recusa = contratoRecusaDeQuemCuida(pedido.autor, lido.valor.fazendas);
  return recusa === null ? sucesso(lido.valor) : falha(recusa);
}

async function guardarNoArquivo(
  arquivos: ArquivoDosContratos,
  contrato: Contrato,
  pedido: PedidoDoPdfDoContrato,
): Promise<Guardado> {
  const { id, contratoId, pdf, autor } = pedido;
  const existente = await arquivos.buscar(id);
  if (!existente.ok) return existente;
  if (existente.valor !== null) {
    return existente.valor.contratoId === contratoId
      ? sucesso({ arquivo: existente.valor, repeticao: 'ja_guardado' })
      : falha({ codigo: 'chave_reutilizada' });
  }
  const registrado = await arquivos.registrar(
    { id, contratoId, clienteId: contrato.clienteId, enviadoPor: autor.id },
    pdf,
  );
  return registrado.ok ? sucesso({ arquivo: registrado.valor, repeticao: 'primeira_vez' }) : registrado;
}

export function criarGuardarPdfDoContrato({ contratos, arquivos }: Dependencias) {
  return async (pedido: PedidoDoPdfDoContrato): Promise<Guardado> => {
    const erro = erroDoArquivo(pedido.pdf);
    if (erro !== null) return falha(erro);
    const contrato = await contratoDeQuemCuida(contratos, pedido);
    return contrato.ok ? guardarNoArquivo(arquivos, contrato.valor, pedido) : contrato;
  };
}
