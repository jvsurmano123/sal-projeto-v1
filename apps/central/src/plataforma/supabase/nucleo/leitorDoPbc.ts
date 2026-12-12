import type { DadosDaTela, DadosDoPbcDaTelaDeVisao, FalhaDeConexao, Leitura } from '@central/aplicacao';
import { falha, sucesso, type Resultado } from '@central/dominio';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { diasAntes, type BaseDoPbc, type DependenciasDoPbc } from './auxiliaresDoPbc.ts';
import { criarLeitorDoFuso } from './cadastroDaPastagem.ts';
import { lerComplementosDoPbc } from './consultasDoPbc.ts';
import { lerHojeDaFazenda } from './leituraDoDia.ts';
import { lerPastosDaFazenda } from './lerPastosDaFazenda.ts';
import { montarLeituraDoPbc, type RegistrosDoPbc } from './montagemDoPbc.ts';
import { pbcDaFazenda, type LeituraDoPbc } from './pbcDaFazenda.ts';
import { lerLinhaDeBaseDoPbc } from './antesEDepoisDoPbc.ts';
import { criarConsultaDaJanelaDaLinhaDeBase, lerRegistrosDoPbc } from './registrosDoPbc.ts';

type Dependencias = DependenciasDoPbc & { readonly lerFuso: ReturnType<typeof criarLeitorDoFuso> };

const CHAVES_DA_BASE = [
  'fazenda',
  'consultora',
  'categorias',
  'versaoDoPan',
  'distribuicoes',
  'rebanhoEventos',
  'acoes',
  'alertas',
  'entregas',
  'aparelhos',
  'reais',
] as const;

function ehBaseDoPbc(valor: unknown): valor is BaseDoPbc {
  if (typeof valor !== 'object' || valor === null) return false;
  return CHAVES_DA_BASE.every((chave) => Reflect.get(valor, chave) !== undefined);
}

async function carregarBase(
  { cliente, relogio, lerFuso }: Dependencias,
  fazendaId: string,
): Promise<Resultado<BaseDoPbc, FalhaDeConexao>> {
  const hojeIso = await lerHojeDaFazenda(relogio, lerFuso, fazendaId);
  if (hojeIso === null) return falha({ codigo: 'falha_no_servidor' });
  const resposta = await cliente.rpc('pbc_da_fazenda', { p_fazenda_id: fazendaId });
  if (resposta.error !== null) return falha(falhaDaConsulta(resposta.status));
  if (resposta.data === null || !ehBaseDoPbc(resposta.data)) return falha({ codigo: 'falha_no_servidor' });
  const ano = Number(hojeIso.slice(0, 4));
  return sucesso({
    fazenda: resposta.data.fazenda,
    consultora: resposta.data.consultora,
    categorias: resposta.data.categorias,
    versaoDoPan: resposta.data.versaoDoPan,
    distribuicoes: resposta.data.distribuicoes,
    rebanhoEventos: resposta.data.rebanhoEventos,
    acoes: resposta.data.acoes,
    alertas: resposta.data.alertas,
    entregas: resposta.data.entregas,
    aparelhos: resposta.data.aparelhos,
    reais: resposta.data.reais,
    hojeIso,
    ano,
    mes: Number(hojeIso.slice(5, 7)),
    inicio90: diasAntes(hojeIso, 90),
  });
}

async function lerRegistrosComLinhaDeBase(
  cliente: DependenciasDoPbc['cliente'],
  fazendaId: string,
  base: BaseDoPbc,
): Promise<Resultado<RegistrosDoPbc, FalhaDeConexao>> {
  const registros = await lerRegistrosDoPbc(cliente, fazendaId);
  if (!registros.ok) return registros;
  const linhaDeBase = await lerLinhaDeBaseDoPbc(
    { implantadaEm: registros.valor.implantadaEm, hojeIso: base.hojeIso, eventosRecentes: base.rebanhoEventos },
    criarConsultaDaJanelaDaLinhaDeBase(cliente, fazendaId),
  );
  if (!linhaDeBase.ok) return linhaDeBase;
  return sucesso({ notas: registros.valor.notas, linhaDeBase: linhaDeBase.valor });
}

export function criarLeitorDaLeituraDoPbc({ cliente, relogio }: DependenciasDoPbc) {
  const lerFuso = criarLeitorDoFuso(cliente);
  const dependencias: Dependencias = { cliente, relogio, lerFuso };
  return async (fazendaId: string): Promise<Resultado<LeituraDoPbc, FalhaDeConexao>> => {
    const base = await carregarBase(dependencias, fazendaId);
    if (!base.ok) return falha(base.erro);
    const [pastagem, registros] = await Promise.all([
      lerPastosDaFazenda(dependencias, fazendaId),
      lerRegistrosComLinhaDeBase(cliente, fazendaId, base.valor),
    ]);
    if (!pastagem.ok) return falha(pastagem.erro);
    if (!registros.ok) return falha(registros.erro);
    const complementos = await lerComplementosDoPbc(dependencias, {
      fazendaId,
      versaoDoPan: base.valor.versaoDoPan,
      mes: base.valor.mes,
      modoDosReais: base.valor.reais ? 'ver' : 'nao_ver',
    });
    if (!complementos.ok) return falha(complementos.erro);
    return sucesso(
      montarLeituraDoPbc(base.valor, pastagem, { complementos: complementos.valor, registros: registros.valor }),
    );
  };
}

export function criarLeitorDoPbc(dependencias: DependenciasDoPbc) {
  const lerLeitura = criarLeitorDaLeituraDoPbc(dependencias);
  return async (fazendaId: string): Leitura<DadosDaTela<DadosDoPbcDaTelaDeVisao>> => {
    const leitura = await lerLeitura(fazendaId);
    if (!leitura.ok) return falha(leitura.erro);
    return sucesso({ origem: 'real', conteudo: pbcDaFazenda(leitura.valor) });
  };
}
