import type { AlvoDoConvite, PapelDaMaximaConvidavel, PerfilDoConviteDaFazenda } from '@central/dominio';

export const ROTULO_DO_PERFIL_CONVIDAVEL: Readonly<Record<PerfilDoConviteDaFazenda, string>> = {
  admin: 'Admin da fazenda (dono)',
  gerente: 'Gerente',
  capataz: 'Capataz',
  vaqueiro: 'Vaqueiro',
  suplementador: 'Suplementador',
  leitura: 'Só leitura',
};

const ROTULO_DO_PAPEL_DA_MAXIMA: Readonly<Record<PapelDaMaximaConvidavel, string>> = {
  consultor: 'Consultor da Máxima',
  gestor: 'Gestor de região da Máxima',
  diretoria: 'Diretoria da Máxima',
  diretoria_tecnica: 'Diretoria técnica da Máxima',
  suporte: 'Suporte da Máxima',
};

export function textoDoPapel(alvo: AlvoDoConvite, nomesDosRetiros: ReadonlyArray<string>): string {
  if (alvo.tipo === 'maxima') return ROTULO_DO_PAPEL_DA_MAXIMA[alvo.papel];
  const retiros = nomesDosRetiros.length === 0 ? '' : ` · ${nomesDosRetiros.join(', ')}`;
  return `${ROTULO_DO_PERFIL_CONVIDAVEL[alvo.perfil]}${retiros}`;
}

export function textoDaValidade(expiraEm: string): string {
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Cuiaba' }).format(
    new Date(expiraEm),
  );
}

const TEXTO_DO_CONVITE_RECUSADO: Readonly<Record<string, string>> = {
  convite_vencido: 'Este convite venceu. Peça outro ao dono da fazenda ou à sua consultora.',
  convite_usado: 'Este convite já foi usado. Se foi você, entre com o e-mail e a senha.',
  convite_revogado: 'Este convite foi cancelado por quem convidou. Peça outro.',
  falha_no_servidor: 'O servidor não respondeu. Tente de novo em alguns minutos.',
  sem_conexao: 'Sem sinal: abrir o convite precisa de internet. Confira a conexão e tente de novo.',
};

export function textoDoConviteRecusado(codigo: string): string {
  return TEXTO_DO_CONVITE_RECUSADO[codigo] ?? 'Este convite não existe. Confira o link ou peça outro.';
}

const TEXTO_DO_ACEITE_RECUSADO: Readonly<Record<string, string>> = {
  conta_existente: 'Este e-mail já tem conta na Central. Entre com o e-mail e a senha, ou fale com quem convidou.',
  senha_curta: 'A senha precisa de pelo menos 8 caracteres.',
  sem_conexao: 'Sem sinal: nada foi gravado. Tente de novo quando conectar.',
};

export function textoDoAceiteRecusado(codigo: string): string {
  return TEXTO_DO_ACEITE_RECUSADO[codigo] ?? textoDoConviteRecusado(codigo);
}

export function tokenDoConvite(colado: string): string {
  const limpo = colado.trim();
  const depois = limpo.split('/convite/')[1];
  return (depois ?? limpo).split(/[?#]/)[0] ?? '';
}
