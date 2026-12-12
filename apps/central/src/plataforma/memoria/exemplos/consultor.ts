import type { FalhaDoPedidoDeGestao } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { ComandosDoConsultor, ExemplosDoConsultor } from '../../../funcionalidades/consultor/portas.ts';
import { AJUDA, AGENTES, CADASTRO, IMPLANTACAO, NOTIFICACOES, PERFIL, PREVISAO } from './consultorDeCarteira.ts';
import { paginaDaBuscaDeExemplo } from './buscaDeExemplo.ts';
import { DESPESAS } from './consultorDasDespesas.ts';
import { BUSCA, CONHECIMENTO, CONVERSA, TRILHA } from './consultorDeRotina.ts';

function pronto<T>(valor: T) {
  return () => Promise.resolve(sucesso(valor));
}

export const exemplosDoConsultor: ExemplosDoConsultor = {
  lerDespesas: pronto(DESPESAS),
  lerConhecimento: pronto(CONHECIMENTO),
  lerTrilha: pronto(TRILHA),
  lerConversa: pronto(CONVERSA),
  lerBusca: (pedido) => Promise.resolve(sucesso({ ...BUSCA, ...paginaDaBuscaDeExemplo(BUSCA.resultados, pedido) })),
  lerNotificacoes: pronto(NOTIFICACOES),
  lerPrevisaoDeNucleo: pronto(PREVISAO),
  lerCadastroDeClientes: pronto(CADASTRO),
  lerImplantacao: pronto(IMPLANTACAO),
  lerAjuda: pronto(AJUDA),
  lerPerfil: pronto(PERFIL),
  lerAgentes: pronto(AGENTES),
};

const SO_EXEMPLO: FalhaDoPedidoDeGestao = { codigo: 'recusado', motivo: 'dados_de_exemplo' };

function soExemplo() {
  return Promise.resolve(falha(SO_EXEMPLO));
}

export const comandosDoConsultorDeExemplo: ComandosDoConsultor = {
  enviarDespesa: soExemplo,
  enviarClienteNovo: soExemplo,
  enviarImplantacao: soExemplo,
  enviarPasto: soExemplo,
  marcarAvisosComoLidos: soExemplo,
  concluirArtigoDaTrilha: soExemplo,
  abrirFazenda: soExemplo,
  gravarSaldoInicial: soExemplo,
  conviteDeAdmin: { convidarPorEmail: soExemplo, criarSemEmail: soExemplo },
  enviarAnexoDaDespesa: soExemplo,
  enviarMesDasDespesas: soExemplo,
  gerarRelatorioDeReembolso: soExemplo,
};
