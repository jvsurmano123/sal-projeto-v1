import { z } from 'zod';

export const CONTRATO_PDF_MAXIMO_EM_BASE64 = 13_981_016;

const sha256 = z.string().regex(/^[0-9a-f]{64}$/);

export const esquemaDeGuardarPdfDoContrato = z.strictObject({
  id: z.uuid(),
  contratoId: z.uuid(),
  pdfBase64: z.base64().min(1).max(CONTRATO_PDF_MAXIMO_EM_BASE64),
});

export const esquemaDoPdfDoContratoGuardado = z.strictObject({
  id: z.uuid(),
  contratoId: z.uuid(),
  caminho: z.string().min(1),
  bytes: z.number().int().positive(),
  enviadoEm: z.string().min(1),
  repeticao: z.enum(['primeira_vez', 'ja_guardado']),
});

export const esquemaDaLinhaDoContratoArquivo = z
  .object({
    id: z.uuid(),
    contrato_id: z.uuid(),
    cliente_id: z.uuid(),
    caminho: z.string().min(1),
    sha256,
    bytes: z.number().int().positive(),
    enviado_por: z.uuid(),
    enviado_em: z.string().min(1),
  })
  .transform((linha) => ({
    id: linha.id,
    contratoId: linha.contrato_id,
    clienteId: linha.cliente_id,
    caminho: linha.caminho,
    sha256: linha.sha256,
    bytes: linha.bytes,
    enviadoPor: linha.enviado_por,
    enviadoEm: linha.enviado_em,
  }));

export const esquemaDaLinhaDoContratoValor = z
  .object({
    contrato_id: z.string(),
    contrato_versao: z.number().int().min(1),
    mensalidade: z.number().min(0),
    vigente_desde: z.iso.date().nullable(),
  })
  .transform((linha) => ({
    contratoId: linha.contrato_id,
    versao: linha.contrato_versao,
    mensalidade: linha.mensalidade,
    vigenteDesde: linha.vigente_desde,
  }));

export type GuardarPdfDoContrato = z.infer<typeof esquemaDeGuardarPdfDoContrato>;
export type PdfDoContratoGuardadoNaResposta = z.infer<typeof esquemaDoPdfDoContratoGuardado>;
