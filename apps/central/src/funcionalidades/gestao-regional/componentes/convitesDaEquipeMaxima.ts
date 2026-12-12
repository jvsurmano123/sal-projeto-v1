import type { ConviteDaLista } from '@central/aplicacao';
import type { PapelNaEquipeMaxima } from '@central/dominio';
import type { PessoasDaEquipeMaximaDeExemplo, RegiaoDaEquipeMaxima } from '../tipos.ts';
import { PAPEIS_DA_EQUIPE_MAXIMA, papelDaEquipeMaximaPedeRegiao } from './acoesDaEquipeMaxima.ts';

export type SituacaoDoConviteNaTela = 'pendente' | 'aceito' | 'vencido' | 'cancelado';

export type ConviteDaEquipeMaxima = ConviteDaLista & {
  readonly alvo: Extract<ConviteDaLista['alvo'], { readonly tipo: 'maxima' }>;
};

const MS_DO_DIA = 24 * 60 * 60 * 1000;

export function ehConviteDaEquipeMaxima(convite: ConviteDaLista): convite is ConviteDaEquipeMaxima {
  return convite.alvo.tipo === 'maxima';
}

export function situacaoDoConviteNaTela(convite: ConviteDaLista, agora: number): SituacaoDoConviteNaTela {
  if (convite.situacao === 'aceito') return 'aceito';
  if (convite.situacao === 'revogado') return 'cancelado';
  return Date.parse(convite.expiraEm) <= agora ? 'vencido' : 'pendente';
}

export function textoDoVencimento(expiraEm: string, agora: number): string {
  const dias = Math.ceil((Date.parse(expiraEm) - agora) / MS_DO_DIA);
  if (dias <= 1) return 'vence em 1 dia';
  return `vence em ${String(dias)} dias`;
}

export function papeisQuePossoConvidar(equipe: PessoasDaEquipeMaximaDeExemplo): ReadonlyArray<PapelNaEquipeMaxima> {
  if (equipe.alcance === 'diretoria') return PAPEIS_DA_EQUIPE_MAXIMA;
  if (equipe.alcance === 'gestor' && equipe.regioesQueGerencio.length > 0) return ['consultor'];
  return [];
}

export function regioesDoConvite(equipe: PessoasDaEquipeMaximaDeExemplo): ReadonlyArray<RegiaoDaEquipeMaxima> {
  if (equipe.alcance === 'diretoria') return equipe.regioes;
  return equipe.regioes.filter(({ id }) => equipe.regioesQueGerencio.includes(id));
}

export function possoConvidar(equipe: PessoasDaEquipeMaximaDeExemplo): boolean {
  return papeisQuePossoConvidar(equipe).length > 0 && regioesDoConvite(equipe).length > 0;
}

function alcancaOConvite(equipe: PessoasDaEquipeMaximaDeExemplo, convite: ConviteDaEquipeMaxima): boolean {
  if (equipe.alcance === 'diretoria') return true;
  if (equipe.alcance !== 'gestor' || convite.alvo.papel !== 'consultor') return false;
  return convite.alvo.regiaoId !== null && equipe.regioesQueGerencio.includes(convite.alvo.regiaoId);
}

export type AcoesDoConvite = { readonly reenviar: boolean; readonly cancelar: boolean };

export function acoesDoConvite(
  equipe: PessoasDaEquipeMaximaDeExemplo,
  convite: ConviteDaEquipeMaxima,
  agora: number,
): AcoesDoConvite {
  if (!alcancaOConvite(equipe, convite)) return { reenviar: false, cancelar: false };
  const situacao = situacaoDoConviteNaTela(convite, agora);
  return { reenviar: situacao !== 'aceito', cancelar: situacao === 'pendente' };
}

export function regiaoDoAlvo(papel: PapelNaEquipeMaxima, regiaoId: string): string | null {
  return papelDaEquipeMaximaPedeRegiao(papel) ? regiaoId : null;
}

export function nomeDaRegiaoDoConvite(
  equipe: PessoasDaEquipeMaximaDeExemplo,
  convite: ConviteDaEquipeMaxima,
): string | null {
  const { regiaoId } = convite.alvo;
  if (regiaoId === null) return null;
  return equipe.regioes.find(({ id }) => id === regiaoId)?.nome ?? null;
}

const TEXTO_DA_RECUSA_DO_CONVITE: Readonly<Record<string, string>> = {
  sem_conexao: 'Sem sinal: convidar precisa de internet. Nada foi enviado.',
  falha_no_servidor: 'O servidor não respondeu: nada foi enviado. Tente de novo.',
  ja_na_equipe: 'Esta pessoa já faz parte da equipe.',
  usuario_de_fazenda:
    'Este e-mail é de um usuário de fazenda. Use outro e-mail para a equipe Máxima ou fale com a diretoria.',
  acao_fora_do_papel_na_equipe: 'O seu papel não convida para este papel. O gestor convida só consultores da região.',
  regiao_obrigatoria: 'Escolha a região do consultor ou do gestor.',
  email_invalido: 'Escreva um e-mail válido.',
  nome_obrigatorio: 'Escreva o nome da pessoa.',
  registro_desatualizado: 'O convite mudou enquanto você olhava. Atualize a tela.',
  situacao_nao_permite: 'Este convite já não está pendente. Atualize a tela.',
  registro_recusado: 'O convite foi recusado. Confira os dados e tente de novo.',
};

export function textoDaRecusaDoConvite(codigo: string): string {
  return TEXTO_DA_RECUSA_DO_CONVITE[codigo] ?? 'Não foi possível enviar o convite. Confira os dados e tente de novo.';
}
