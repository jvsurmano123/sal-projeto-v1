import { falha } from '@central/dominio';
import type { Resultado } from '@central/dominio';
import type {
  ComandosDoConsultor,
  ErroDeExemplo,
  ExemplosDoConsultor,
} from '../../funcionalidades/consultor/portas.ts';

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

export const comandosDoConsultorIndisponiveis: ComandosDoConsultor = {
  enviarDespesa: () => Promise.resolve(falha({ codigo: 'falha_no_servidor' })),
  enviarClienteNovo: () => Promise.resolve(falha({ codigo: 'falha_no_servidor' })),
  enviarImplantacao: () => Promise.resolve(falha({ codigo: 'falha_no_servidor' })),
  enviarPasto: () => Promise.resolve(falha({ codigo: 'falha_no_servidor' })),
  marcarAvisosComoLidos: () => Promise.resolve(falha({ codigo: 'falha_no_servidor' })),
  concluirArtigoDaTrilha: () => Promise.resolve(falha({ codigo: 'falha_no_servidor' })),
};
