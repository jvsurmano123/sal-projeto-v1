import { sucesso } from '@central/dominio';
import type { ExemplosDoConsultor } from '../../../funcionalidades/consultor/portas.ts';
import { AJUDA, AGENTES, CADASTRO, IMPLANTACAO, NOTIFICACOES, PERFIL, PREVISAO } from './consultorDeCarteira.ts';
import { BUSCA, CONHECIMENTO, CONVERSA, DESPESAS } from './consultorDeRotina.ts';

function pronto<T>(valor: T) {
  return () => Promise.resolve(sucesso(valor));
}

export const exemplosDoConsultor: ExemplosDoConsultor = {
  lerDespesas: pronto(DESPESAS),
  lerConhecimento: pronto(CONHECIMENTO),
  lerConversa: pronto(CONVERSA),
  lerBusca: pronto(BUSCA),
  lerNotificacoes: pronto(NOTIFICACOES),
  lerPrevisaoDeNucleo: pronto(PREVISAO),
  lerCadastroDeClientes: pronto(CADASTRO),
  lerImplantacao: pronto(IMPLANTACAO),
  lerAjuda: pronto(AJUDA),
  lerPerfil: pronto(PERFIL),
  lerAgentes: pronto(AGENTES),
};
