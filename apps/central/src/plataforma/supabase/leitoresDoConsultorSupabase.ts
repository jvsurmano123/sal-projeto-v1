import type { Relogio } from '@central/aplicacao';
import { esquemaDaLinhaDaDespesa } from '@central/contratos';
import { falha, sucesso, type Resultado } from '@central/dominio';
import type { ConsultorReal } from '../../funcionalidades/consultor/portas.ts';
import type { BuscaDoConsultor } from '../../funcionalidades/consultor/tipos.ts';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { lerLinhas } from './leitorDaGestaoSupabase.ts';
import { diaDeHoje } from './leitorDaRegiaoSupabase.ts';
import { avisosDaPessoa, despesasDoMes, perfilDaPessoa, resultadosDaBusca } from './linhasDoConsultor.ts';
import { cadastroDaCarteira } from './implantacaoDoConsultor.ts';
import { lerImplantacaoSupabase } from './implantacaoSupabase.ts';
import { falhaDaConsulta } from './respostaDaLeitura.ts';

type Falha = { readonly codigo: string };
type Resposta<T> = { readonly data: T | null; readonly error: unknown; readonly status: number };

const LIMITE_DE_AVISOS = 200;
const LIMITE_DA_BUSCA = 1000;

export function linhasOuFalha<T>(resposta: Resposta<ReadonlyArray<T>>): Resultado<ReadonlyArray<T>, Falha> {
  return resposta.error === null ? sucesso(resposta.data ?? []) : falha(falhaDaConsulta(resposta.status));
}

export async function quemSou(cliente: ClienteSupabase): Promise<Resultado<string, Falha>> {
  const sessao = await cliente.auth.getSession();
  const eu = sessao.data.session?.user.id;
  return eu === undefined ? falha({ codigo: 'sem_sessao' }) : sucesso(eu);
}

async function lerDespesas(cliente: ClienteSupabase, hoje: string) {
  const eu = await quemSou(cliente);
  if (!eu.ok) return eu;
  const inicio = `${hoje.slice(0, 7)}-01`;
  const [despesas, visitas, fazendas] = await Promise.all([
    cliente.from('despesa_do_consultor').select().eq('consultor_id', eu.valor).gte('dia', inicio).lte('dia', hoje),
    cliente
      .from('visita')
      .select('id, fazenda_id, dia, km_inicial, km_final, situacao')
      .eq('consultor_id', eu.valor)
      .gte('dia', inicio)
      .lte('dia', hoje)
      .neq('situacao', 'cancelada')
      .order('dia', { ascending: false }),
    cliente.from('fazenda').select('id, nome'),
  ]);
  const lidas = lerLinhas(despesas, esquemaDaLinhaDaDespesa);
  if (!lidas.ok) return lidas;
  const visitasLidas = linhasOuFalha(visitas);
  if (!visitasLidas.ok) return visitasLidas;
  const fazendasLidas = linhasOuFalha(fazendas);
  if (!fazendasLidas.ok) return fazendasLidas;
  return sucesso(
    despesasDoMes({ hoje, despesas: lidas.valor, visitas: visitasLidas.valor, fazendas: fazendasLidas.valor }),
  );
}

async function lerNotificacoes(cliente: ClienteSupabase) {
  const eu = await quemSou(cliente);
  if (!eu.ok) return eu;
  const resposta = await cliente
    .from('aviso_do_usuario')
    .select('id, gravidade, titulo, texto, criado_em, lida_em')
    .eq('usuario_id', eu.valor)
    .order('criado_em', { ascending: false })
    .limit(LIMITE_DE_AVISOS);
  const lidas = linhasOuFalha(resposta);
  return lidas.ok ? sucesso(avisosDaPessoa(lidas.valor)) : lidas;
}

async function lerPerfil(cliente: ClienteSupabase) {
  const eu = await quemSou(cliente);
  if (!eu.ok) return eu;
  const [usuario, papeis] = await Promise.all([
    cliente.from('usuario').select('nome').eq('id', eu.valor).maybeSingle(),
    cliente.from('equipe_maxima').select('papel').eq('usuario_id', eu.valor).eq('ativo', true),
  ]);
  if (usuario.error !== null) return falha(falhaDaConsulta(usuario.status));
  const lidos = linhasOuFalha(papeis);
  if (!lidos.ok) return lidos;
  return sucesso(
    perfilDaPessoa(
      usuario.data?.nome ?? '',
      lidos.valor.map(({ papel }) => papel),
    ),
  );
}

async function lerBusca(cliente: ClienteSupabase) {
  const respostas = await Promise.all([
    cliente.from('cliente').select('id, nome').eq('ativo', true).limit(LIMITE_DA_BUSCA),
    cliente.from('fazenda').select('id, nome, cliente_id, municipio, uf').eq('ativa', true).limit(LIMITE_DA_BUSCA),
    cliente.from('lote').select('id, nome, codigo, fazenda_id').eq('situacao', 'ativo').limit(LIMITE_DA_BUSCA),
    cliente.from('pasto').select('id, nome, fazenda_id').eq('ativo', true).limit(LIMITE_DA_BUSCA),
  ]);
  const falhou = respostas.find((resposta) => resposta.error !== null);
  if (falhou !== undefined) return falha(falhaDaConsulta(falhou.status));
  const [clientes, fazendas, lotes, pastos] = respostas;
  const busca: BuscaDoConsultor = {
    origem: 'banco',
    resultados: resultadosDaBusca({
      clientes: clientes.data ?? [],
      fazendas: fazendas.data ?? [],
      lotes: lotes.data ?? [],
      pastos: pastos.data ?? [],
    }),
  };
  return sucesso(busca);
}

async function lerCadastro(cliente: ClienteSupabase) {
  const lidos = linhasOuFalha(await cliente.from('cliente').select('nome, cpf_cnpj'));
  return lidos.ok ? sucesso(cadastroDaCarteira(lidos.valor)) : lidos;
}

export function criarLeitoresDoConsultorSupabase(
  cliente: ClienteSupabase,
  relogio: Relogio,
): Omit<ConsultorReal['leitores'], 'lerTrilha' | 'lerPrevisaoDeNucleo'> {
  return {
    lerDespesas: () => lerDespesas(cliente, diaDeHoje(relogio)),
    lerNotificacoes: () => lerNotificacoes(cliente),
    lerPerfil: () => lerPerfil(cliente),
    lerBusca: () => lerBusca(cliente),
    lerCadastroDeClientes: () => lerCadastro(cliente),
    lerImplantacao: (fazendaId) =>
      lerImplantacaoSupabase(cliente, fazendaId, new Date(relogio.agora()).toISOString()),
  };
}
