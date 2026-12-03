import { falha, sucesso, type Resultado } from '@central/dominio';
import type { ExemplosDaGestao } from '../../funcionalidades/gestao-regional/portas.ts';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { carteiraDaRegiao, equipeDaRegiao, type LinhasDaRegiao } from './regiaoDaGestao.ts';
import { falhaDaConsulta } from './respostaDaLeitura.ts';

type Falha = { readonly codigo: string };

function consultas(cliente: ClienteSupabase) {
  return Promise.all([
    cliente.from('equipe_maxima').select('usuario_id, papel, regiao_id, ativo'),
    cliente.from('usuario').select('id, nome'),
    cliente.from('regiao').select('id, nome'),
    cliente.from('fazenda').select('id, cliente_id'),
    cliente.from('cliente').select('id, nome'),
    cliente.from('atribuicao_cliente').select('cliente_id, consultor_id, tipo, inicio, fim, temporaria'),
    cliente.from('contrato').select('cliente_id, versao, fim, situacao'),
    cliente.from('visita').select('consultor_id, dia, situacao'),
    cliente.from('lote_composicao').select('fazenda_id, cabecas'),
  ]);
}

async function lerLinhasDaRegiao(
  cliente: ClienteSupabase,
  hoje: () => string,
): Promise<Resultado<LinhasDaRegiao, Falha>> {
  const sessao = await cliente.auth.getSession();
  const eu = sessao.data.session?.user.id;
  if (eu === undefined) return falha({ codigo: 'sem_sessao' });
  const respostas = await consultas(cliente);
  const falhou = respostas.find(({ error }) => error !== null);
  if (falhou !== undefined) return falha(falhaDaConsulta(falhou.status));
  const [equipe, usuarios, regioes, fazendas, clientes, atribuicoes, contratos, visitas, composicoes] = respostas;
  return sucesso({
    eu,
    hoje: hoje(),
    equipe: equipe.data ?? [],
    usuarios: usuarios.data ?? [],
    regioes: regioes.data ?? [],
    fazendas: fazendas.data ?? [],
    clientes: clientes.data ?? [],
    atribuicoes: atribuicoes.data ?? [],
    contratos: contratos.data ?? [],
    visitas: visitas.data ?? [],
    composicoes: composicoes.data ?? [],
  });
}

export function hojeNaFazenda() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Cuiaba' }).format(new Date());
}

export function criarLeitorDaRegiaoSupabase(
  cliente: ClienteSupabase,
  hoje: () => string = hojeNaFazenda,
): Pick<ExemplosDaGestao, 'lerEquipe' | 'lerCarteiraDaRegiao'> {
  return {
    lerEquipe: async () => {
      const linhas = await lerLinhasDaRegiao(cliente, hoje);
      return linhas.ok ? sucesso(equipeDaRegiao(linhas.valor)) : linhas;
    },
    lerCarteiraDaRegiao: async () => {
      const linhas = await lerLinhasDaRegiao(cliente, hoje);
      return linhas.ok ? sucesso(carteiraDaRegiao(linhas.valor)) : linhas;
    },
  };
}
