import { falha } from '@central/dominio';
import type { Resultado } from '@central/dominio';
import type { ErroDeExemplo, ExemplosDoConsultor } from '../../funcionalidades/consultor/portas.ts';

const MOTIVO = 'A leitura ainda não vem do banco para as ferramentas do consultor.';

function leitura<T>(): () => Promise<Resultado<T, ErroDeExemplo>> {
  return () => Promise.resolve(falha({ codigo: 'indisponivel', motivo: MOTIVO }));
}

function leituraDaFazenda<T>(): (fazendaId: string) => Promise<Resultado<T, ErroDeExemplo>> {
  return () => Promise.resolve(falha({ codigo: 'indisponivel', motivo: MOTIVO }));
}

export const exemplosDoConsultorIndisponiveis: ExemplosDoConsultor = {
  lerDespesas: leitura(),
  lerConhecimento: leitura(),
  lerTrilha: leitura(),
  lerConversa: leitura(),
  lerBusca: leitura(),
  lerNotificacoes: leitura(),
  lerPrevisaoDeNucleo: leitura(),
  lerCadastroDeClientes: leitura(),
  lerImplantacao: leituraDaFazenda(),
  lerAjuda: leitura(),
  lerPerfil: leitura(),
  lerAgentes: leitura(),
};
