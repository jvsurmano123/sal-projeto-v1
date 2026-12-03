import { criarRelogioEmMemoria } from '@central/aplicacao/testes/emMemoria.ts';
import type { ClienteNovo, DespesaDoConsultor } from '@central/dominio';
import { instanteDeTeste } from '@central/dominio/testes';
import { ligarConsultor, type RepositoriosDoConsultor } from '../consultor.ts';
import { criarRepositorioEmMemoria } from './gestaoEmMemoria.ts';
import { AGORA, type PerfilDeTeste } from './padroesEmMemoria.ts';

export function montarConsultorEmMemoria(perfil: PerfilDeTeste) {
  const repositorios: RepositoriosDoConsultor = {
    despesas: criarRepositorioEmMemoria<DespesaDoConsultor>(),
    clientes: criarRepositorioEmMemoria<ClienteNovo>(),
    implantacao: criarRepositorioEmMemoria(),
  };
  const servidor = ligarConsultor({
    ...repositorios,
    lerUsuarioParaAutorizar: (id) => Promise.resolve({ id, ...perfil }),
    relogio: criarRelogioEmMemoria(instanteDeTeste(AGORA)),
  });
  return { servidor, repositorios };
}
