import type { Relogio } from '@central/aplicacao';
import { criarFuso, falha, paraDiaDaFazenda, sucesso, type Resultado } from '@central/dominio';
import type { ExemplosDaGestao, RecorteDaGestao } from '../../funcionalidades/gestao-regional/portas.ts';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { carteiraDaRegiao, equipeDaRegiao, type LinhasDaRegiao } from './regiaoDaGestao.ts';
import { recortarLinhasDaRegiao } from './recorteDaRegiao.ts';
import { saudesPreferindoACompleta } from './saudeDaRegiao.ts';
import { pessoasDaEquipeMaxima } from './pessoasDaEquipeMaxima.ts';
import { falhaDaConsulta } from './respostaDaLeitura.ts';

type Falha = { readonly codigo: string };

const FUSO_DA_MAXIMA = criarFuso('America/Cuiaba');

function linhas<T>(resposta: { readonly data: ReadonlyArray<T> | null }): ReadonlyArray<T> {
  return resposta.data ?? [];
}

function consultas(cliente: ClienteSupabase) {
  return Promise.all([
    cliente.from('equipe_maxima').select('usuario_id, papel, regiao_id, ativo'),
    cliente.from('usuario').select('id, nome, ativo'),
    cliente.from('regiao').select('id, nome'),
    cliente.from('fazenda').select('id, cliente_id, regiao_id'),
    cliente.from('cliente').select('id, nome'),
    cliente.from('atribuicao_cliente').select('cliente_id, consultor_id, tipo, inicio, fim, temporaria'),
    cliente.from('contrato').select('cliente_id, versao, fim, situacao'),
    cliente.from('visita').select('consultor_id, dia, situacao, fazenda_id'),
    cliente.from('lote_composicao').select('fazenda_id, cabecas'),
    cliente.from('saude_do_cliente_completa').select('fazenda_id, cliente_id, situacao, nota, faixa, areas'),
    cliente
      .from('saude_do_cliente')
      .select('fazenda_id, cliente_id, situacao, nota_sem_satisfacao, faixa_sem_satisfacao, areas'),
  ]);
}

export async function lerLinhasDaRegiao(
  cliente: ClienteSupabase,
  hoje: () => string,
  recorte?: RecorteDaGestao,
): Promise<Resultado<LinhasDaRegiao, Falha>> {
  const sessao = await cliente.auth.getSession();
  const eu = sessao.data.session?.user.id;
  if (eu === undefined) return falha({ codigo: 'sem_sessao' });
  const respostas = await consultas(cliente);
  const falhou = respostas.find(({ error }) => error !== null);
  if (falhou !== undefined) return falha(falhaDaConsulta(falhou.status));
  const [
    equipe,
    usuarios,
    regioes,
    fazendas,
    clientes,
    atribuicoes,
    contratos,
    visitas,
    composicoes,
    completas,
    simples,
  ] = respostas;
  return sucesso(
    recortarLinhasDaRegiao(
      {
        eu,
        hoje: hoje(),
        equipe: linhas(equipe),
        usuarios: linhas(usuarios),
        regioes: linhas(regioes),
        fazendas: linhas(fazendas),
        clientes: linhas(clientes),
        atribuicoes: linhas(atribuicoes),
        contratos: linhas(contratos),
        visitas: linhas(visitas),
        composicoes: linhas(composicoes),
        saudes: saudesPreferindoACompleta(linhas(completas), linhas(simples)),
      },
      recorte?.regiaoId,
    ),
  );
}

export function diaDeHoje(relogio: Relogio): string {
  const agora = relogio.agora();
  return FUSO_DA_MAXIMA.ok ? paraDiaDaFazenda(agora, FUSO_DA_MAXIMA.valor) : new Date(agora).toISOString().slice(0, 10);
}

export function criarLeitorDaRegiaoSupabase(
  cliente: ClienteSupabase,
  relogio: Relogio,
): Pick<ExemplosDaGestao, 'lerEquipe' | 'lerCarteiraDaRegiao' | 'lerPessoasDaEquipeMaxima'> {
  return {
    lerEquipe: async (recorte) => {
      const linhas = await lerLinhasDaRegiao(cliente, () => diaDeHoje(relogio), recorte);
      return linhas.ok ? sucesso(equipeDaRegiao(linhas.valor)) : linhas;
    },
    lerCarteiraDaRegiao: async (recorte) => {
      const linhas = await lerLinhasDaRegiao(cliente, () => diaDeHoje(relogio), recorte);
      return linhas.ok ? sucesso(carteiraDaRegiao(linhas.valor)) : linhas;
    },
    lerPessoasDaEquipeMaxima: async () => {
      const linhas = await lerLinhasDaRegiao(cliente, () => diaDeHoje(relogio));
      return linhas.ok ? sucesso(pessoasDaEquipeMaxima(linhas.valor)) : linhas;
    },
  };
}
