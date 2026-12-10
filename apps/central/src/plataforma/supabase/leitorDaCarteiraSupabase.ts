import { ErroInterno, falha, sucesso, type AreasDaSaude, type EstadoDaArea, type FaixaDaSaude } from '@central/dominio';
import type {
  FalhaDeConexao,
  FazendaComVinculo,
  LeitorDaCarteira,
  ResumoDaCarteira,
  SaudeDaFazenda,
  SituacaoDaSaudeDaFazenda,
} from '@central/aplicacao';
import type { Json } from '@central/contratos';
import type { ClienteSupabase } from './clienteSupabase.ts';

const STATUS_SEM_RESPOSTA = 0;

function falhaDaLeitura(status: number): FalhaDeConexao {
  return status === STATUS_SEM_RESPOSTA ? { codigo: 'sem_conexao' } : { codigo: 'falha_no_servidor' };
}

type FazendaLida = {
  readonly id: string;
  readonly nome: string;
  readonly municipio: string | null;
  readonly uf: string | null;
  readonly ativa: boolean;
  readonly cliente: { readonly id: string; readonly nome: string };
};

const ESTADOS_DA_AREA: Readonly<Record<string, EstadoDaArea>> = {
  verde: 'verde',
  amarelo: 'amarelo',
  vermelho: 'vermelho',
  sem_base: 'sem_base',
};

const FAIXAS: Readonly<Record<string, FaixaDaSaude>> = {
  verde: 'verde',
  amarelo: 'amarelo',
  vermelho: 'vermelho',
  sem_base: 'sem_base',
  em_implantacao: 'em_implantacao',
};

function paraFazendaComVinculo(fazenda: FazendaLida): FazendaComVinculo {
  return {
    fazendaId: fazenda.id,
    nome: fazenda.nome,
    municipio: fazenda.municipio ?? undefined,
    uf: fazenda.uf ?? undefined,
    ativa: fazenda.ativa,
    clienteId: fazenda.cliente.id,
    clienteNome: fazenda.cliente.nome,
  };
}

function situacaoDaLinha(valor: string): SituacaoDaSaudeDaFazenda {
  if (valor === 'calculada' || valor === 'sem_nota' || valor === 'em_implantacao') return valor;
  throw new ErroInterno(`saúde com situação desconhecida: ${valor}`);
}

function faixaDaLinha(valor: string): FaixaDaSaude {
  const faixa = FAIXAS[valor];
  if (faixa === undefined) throw new ErroInterno(`saúde com faixa desconhecida: ${valor}`);
  return faixa;
}

function ehObjeto(valor: Json): valor is { readonly [chave: string]: Json | undefined } {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function areaDaLinha(valor: Json, area: string): EstadoDaArea {
  if (!ehObjeto(valor)) return 'sem_base';
  const estado = valor[area];
  return typeof estado === 'string' ? (ESTADOS_DA_AREA[estado] ?? 'sem_base') : 'sem_base';
}

function areasDaLinha(valor: Json): AreasDaSaude {
  return {
    nutricao: areaDaLinha(valor, 'nutricao'),
    pastagem: areaDaLinha(valor, 'pastagem'),
    sanidade: areaDaLinha(valor, 'sanidade'),
    rebanho: areaDaLinha(valor, 'rebanho'),
    rotina: areaDaLinha(valor, 'rotina'),
  };
}

function paraSaude(linha: {
  readonly fazenda_id: string;
  readonly cliente_id: string;
  readonly situacao: string;
  readonly nota_sem_satisfacao: number | null;
  readonly faixa_sem_satisfacao: string;
  readonly areas: Json;
}): SaudeDaFazenda {
  return {
    fazendaId: linha.fazenda_id,
    clienteId: linha.cliente_id,
    situacao: situacaoDaLinha(linha.situacao),
    nota: linha.nota_sem_satisfacao,
    faixa: faixaDaLinha(linha.faixa_sem_satisfacao),
    areas: areasDaLinha(linha.areas),
  };
}

async function lerSaudes(cliente: ClienteSupabase, fazendaIds: ReadonlyArray<string>) {
  if (fazendaIds.length === 0) return sucesso([]);
  const { data, error, status } = await cliente
    .from('saude_do_cliente')
    .select('fazenda_id, cliente_id, situacao, nota_sem_satisfacao, faixa_sem_satisfacao, areas')
    .in('fazenda_id', fazendaIds);
  if (error !== null) return falha(falhaDaLeitura(status));
  return sucesso(data.map(paraSaude));
}

async function lerContratos(cliente: ClienteSupabase, clienteIds: ReadonlyArray<string>) {
  if (clienteIds.length === 0) return sucesso([]);
  const { data, error, status } = await cliente
    .from('contrato')
    .select('cliente_id, fim')
    .in('cliente_id', clienteIds)
    .eq('situacao', 'vigente');
  if (error !== null) return falha(falhaDaLeitura(status));
  return sucesso(data.map(({ cliente_id, fim }) => ({ clienteId: cliente_id, fim })));
}

async function lerAlertas(cliente: ClienteSupabase, fazendaIds: ReadonlyArray<string>) {
  if (fazendaIds.length === 0) return sucesso([]);
  const { data, error, status } = await cliente
    .from('alerta_da_fazenda')
    .select('fazenda_id')
    .in('fazenda_id', fazendaIds)
    .neq('situacao', 'fechado');
  if (error !== null) return falha(falhaDaLeitura(status));
  return sucesso(data.map(({ fazenda_id }) => ({ fazendaId: fazenda_id })));
}

async function lerUltimasVisitas(cliente: ClienteSupabase, fazendaIds: ReadonlyArray<string>) {
  if (fazendaIds.length === 0) return sucesso([]);
  const { data, error, status } = await cliente
    .from('visita')
    .select('fazenda_id, dia')
    .in('fazenda_id', fazendaIds)
    .eq('situacao', 'concluida')
    .order('dia', { ascending: false });
  if (error !== null) return falha(falhaDaLeitura(status));
  return sucesso(data.map(({ fazenda_id, dia }) => ({ fazendaId: fazenda_id, dia })));
}

export function criarLeitorDaCarteiraSupabase(cliente: ClienteSupabase): LeitorDaCarteira {
  return {
    lerFazendasComVinculo: async (usuarioId) => {
      const { data, error, status } = await cliente
        .from('vinculo_fazenda')
        .select('fazenda(id, nome, municipio, uf, ativa, cliente(id, nome))')
        .eq('usuario_id', usuarioId);
      if (error !== null) {
        return falha(falhaDaLeitura(status));
      }
      return sucesso(data.map((vinculo) => paraFazendaComVinculo(vinculo.fazenda)));
    },
    lerResumoDaCarteira: async (fazendaIds, clienteIds) => {
      const [saudes, contratos, ultimasVisitas, alertas] = await Promise.all([
        lerSaudes(cliente, fazendaIds),
        lerContratos(cliente, clienteIds),
        lerUltimasVisitas(cliente, fazendaIds),
        lerAlertas(cliente, fazendaIds),
      ]);
      if (!saudes.ok) return saudes;
      if (!contratos.ok) return contratos;
      if (!ultimasVisitas.ok) return ultimasVisitas;
      if (!alertas.ok) return alertas;
      const resumo: ResumoDaCarteira = {
        saudes: saudes.valor,
        contratos: contratos.valor,
        ultimasVisitas: ultimasVisitas.valor,
        alertas: alertas.valor,
      };
      return sucesso(resumo);
    },
  };
}
