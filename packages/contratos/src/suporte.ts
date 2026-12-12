import {
  CAMPOS_DOS_DADOS_TECNICOS,
  SITUACOES_DO_CHAMADO,
  TAMANHO_MAXIMO_DA_DESCRICAO_DO_CHAMADO,
  TAMANHO_MAXIMO_DA_RESPOSTA_DO_CHAMADO,
  TAMANHO_MAXIMO_DA_ROTA_DO_CHAMADO,
  TAMANHO_MAXIMO_DO_DADO_TECNICO,
} from '@central/dominio';
import { z } from 'zod';

const dadoTecnico = z.string().max(TAMANHO_MAXIMO_DO_DADO_TECNICO);

export const esquemaDosDadosTecnicosDoChamado = z.strictObject({
  versao: dadoTecnico,
  aparelho: dadoTecnico,
  tela: dadoTecnico,
  conexao: z.enum(['online', 'offline']),
  ultimoErro: dadoTecnico.nullable(),
});

export const CAMPOS_PERMITIDOS_NOS_DADOS_TECNICOS = CAMPOS_DOS_DADOS_TECNICOS;

export const esquemaDeAbrirChamado = z.strictObject({
  chave: z.uuid(),
  id: z.uuid(),
  rota: z.string().trim().min(1).max(TAMANHO_MAXIMO_DA_ROTA_DO_CHAMADO),
  descricao: z.string().trim().min(1).max(TAMANHO_MAXIMO_DA_DESCRICAO_DO_CHAMADO),
  dadosTecnicos: esquemaDosDadosTecnicosDoChamado,
});

export const esquemaDoChamadoAberto = z.strictObject({ id: z.uuid() });

export const esquemaDeResponderChamado = z.strictObject({
  chave: z.uuid(),
  chamadoId: z.uuid(),
  resposta: z.string().trim().min(1).max(TAMANHO_MAXIMO_DA_RESPOSTA_DO_CHAMADO),
});

export const esquemaDoChamadoRespondido = z.strictObject({ id: z.uuid() });

export const esquemaDaSituacaoDoChamado = z.enum(SITUACOES_DO_CHAMADO);

export type AbrirChamado = z.infer<typeof esquemaDeAbrirChamado>;
export type ChamadoAbertoNaResposta = z.infer<typeof esquemaDoChamadoAberto>;
export type ResponderChamado = z.infer<typeof esquemaDeResponderChamado>;
export type ChamadoRespondidoNaResposta = z.infer<typeof esquemaDoChamadoRespondido>;
export type DadosTecnicosNoPedido = z.infer<typeof esquemaDosDadosTecnicosDoChamado>;

export const esquemaDeLerCapturaDoChamado = z.strictObject({ chamadoId: z.uuid() });

export const esquemaDaCapturaDoChamado = z.strictObject({ url: z.url().nullable() });

export type LerCapturaDoChamado = z.infer<typeof esquemaDeLerCapturaDoChamado>;
export type CapturaDoChamadoNaResposta = z.infer<typeof esquemaDaCapturaDoChamado>;
