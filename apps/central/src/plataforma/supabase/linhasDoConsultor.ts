import { totaisDasDespesas, type DespesaDoConsultor } from '@central/dominio';
import type {
  AvisoDaCentral,
  ClienteDaDespesa,
  DespesasDoMes,
  LancamentoDeDespesa,
  NotificacoesDoConsultor,
  ParteDaDespesa,
  PerfilDoConsultor,
  ResultadoDeBusca,
  VisitaDaDespesa,
} from '../../funcionalidades/consultor/tipos.ts';
import { ROTULO_DA_CATEGORIA } from './rotulosDaDespesa.ts';

const FUSO_DA_MAXIMA = 'America/Cuiaba';

const FUNCAO_DO_PAPEL: Readonly<Record<string, string>> = {
  consultor: 'Consultor',
  gestor: 'Gestor da região',
  diretoria: 'Diretoria',
  diretoria_tecnica: 'Diretoria técnica',
};

type Nomeado = { readonly id: string; readonly nome: string };

export type VisitaDoMes = {
  readonly id: string;
  readonly fazenda_id: string;
  readonly dia: string;
  readonly km_inicial: number | null;
  readonly km_final: number | null;
  readonly situacao: string;
};

export type LinhaDaParteDaDespesa = {
  readonly id: string;
  readonly despesa_id: string;
  readonly cliente_id: string | null;
  readonly valor: number;
  readonly repassar: boolean;
};

export type FotoDoOdometro = { readonly visita_id: string; readonly caminho: string };

export type LinhasDasDespesas = {
  readonly hoje: string;
  readonly despesas: ReadonlyArray<DespesaDoConsultor>;
  readonly partes: ReadonlyArray<LinhaDaParteDaDespesa>;
  readonly visitas: ReadonlyArray<VisitaDoMes>;
  readonly fazendas: ReadonlyArray<Nomeado & { readonly cliente_id: string }>;
  readonly clientes: ReadonlyArray<Nomeado>;
  readonly kmPadrao: number | null;
  readonly fotosDoOdometro: ReadonlyArray<FotoDoOdometro>;
  readonly envioDoMes: string | null;
};

const CLIENTE_ABSORVIDO = 'Absorvido pela Máxima';

export function diaCurto(dia: string): string {
  return `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
}

export function nomeDoMes(dia: string): string {
  const formato = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return formato.format(Date.parse(`${dia.slice(0, 7)}-01T12:00:00Z`));
}

function nomeDe(lista: ReadonlyArray<Nomeado>, id: string | null): string {
  return lista.find((item) => item.id === id)?.nome ?? 'fazenda sem acesso';
}

function kmDaVisita(visita: VisitaDoMes): number | null {
  if (visita.situacao !== 'concluida' || visita.km_inicial === null || visita.km_final === null) return null;
  return visita.km_final - visita.km_inicial;
}

function partesDaDespesa(
  partes: ReadonlyArray<LinhaDaParteDaDespesa>,
  clientes: ReadonlyArray<Nomeado>,
  despesaId: string,
): ReadonlyArray<ParteDaDespesa> {
  return partes
    .filter((parte) => parte.despesa_id === despesaId)
    .map((parte) => ({
      id: parte.id,
      clienteId: parte.cliente_id ?? '',
      cliente: parte.cliente_id === null ? CLIENTE_ABSORVIDO : nomeDe(clientes, parte.cliente_id),
      valor: parte.valor,
      repassar: parte.repassar,
    }));
}

function visitasDaDespesa(linhas: LinhasDasDespesas): ReadonlyArray<VisitaDaDespesa> {
  const clienteDaVisita = (fazendaId: string) => {
    const fazenda = linhas.fazendas.find(({ id }) => id === fazendaId);
    if (fazenda === undefined) return null;
    return linhas.clientes.find(({ id }) => id === fazenda.cliente_id) ?? null;
  };
  return linhas.visitas.map((visita) => {
    const cliente = clienteDaVisita(visita.fazenda_id);
    return {
      id: visita.id,
      rotulo: `${nomeDe(linhas.fazendas, visita.fazenda_id)} · ${diaCurto(visita.dia)}`,
      dia: visita.dia,
      clienteId: cliente?.id ?? null,
      cliente: cliente?.nome ?? 'cliente sem acesso',
      km: kmDaVisita(visita),
      fotoCaminho: linhas.fotosDoOdometro.find(({ visita_id }) => visita_id === visita.id)?.caminho ?? null,
    };
  });
}

function lancamentosDaDespesa(
  linhas: LinhasDasDespesas,
  visitas: ReadonlyArray<VisitaDaDespesa>,
): ReadonlyArray<LancamentoDeDespesa> {
  const rotuloDa = (id: string | null) => visitas.find((visita) => visita.id === id)?.rotulo ?? 'Sem visita';
  return linhas.despesas
    .filter((despesa) => despesa.situacao !== 'anulada')
    .map((despesa) => ({
      id: despesa.id,
      dia: diaCurto(despesa.dia),
      diaIso: despesa.dia,
      visitaId: despesa.visitaId,
      visita: rotuloDa(despesa.visitaId),
      tipo: ROTULO_DA_CATEGORIA[despesa.categoria],
      categoria: despesa.categoria,
      detalhe: despesa.detalhe,
      km: despesa.km ?? 0,
      fotos: despesa.fotoRef === null ? 0 : 1,
      valor: despesa.valor,
      situacao: despesa.situacao,
      motivo: despesa.motivo,
      fotoRef: despesa.fotoRef,
      semComprovante: despesa.semComprovante,
      motivoSemComprovante: despesa.motivoSemComprovante,
      repassar: despesa.repassar,
      valorPorKm: despesa.valorPorKm,
      motivoDoAjuste: despesa.motivoDoAjuste,
      partes: partesDaDespesa(linhas.partes, linhas.clientes, despesa.id),
    }))
    .toSorted((a, b) => b.diaIso.localeCompare(a.diaIso));
}

function despesasComPartes(linhas: LinhasDasDespesas): ReadonlyArray<DespesaDoConsultor> {
  return linhas.despesas.map((despesa) => ({
    ...despesa,
    partes: linhas.partes
      .filter((parte) => parte.despesa_id === despesa.id)
      .map((parte) => ({
        id: parte.id,
        clienteId: parte.cliente_id ?? '',
        valor: parte.valor,
        repassar: parte.repassar,
      })),
  }));
}

export function despesasDoMes(linhas: LinhasDasDespesas): DespesasDoMes {
  const visitas = visitasDaDespesa(linhas);
  const clientes: ReadonlyArray<ClienteDaDespesa> = linhas.clientes.map(({ id, nome }) => ({ id, nome }));
  return {
    origem: 'banco',
    mes: nomeDoMes(linhas.hoje),
    mesIso: `${linhas.hoje.slice(0, 7)}-01`,
    hoje: linhas.hoje,
    envio:
      linhas.envioDoMes === null
        ? { situacao: 'aberto', enviadoEm: null }
        : { situacao: 'enviado', enviadoEm: linhas.envioDoMes },
    valorPorKm: linhas.kmPadrao,
    visitas,
    clientes,
    lancamentos: lancamentosDaDespesa(linhas, visitas),
    totais: totaisDasDespesas(despesasComPartes(linhas)),
  };
}

export type LinhaDoAviso = {
  readonly id: string;
  readonly gravidade: string;
  readonly titulo: string;
  readonly texto: string;
  readonly criado_em: string;
  readonly lida_em: string | null;
  readonly origem?: string;
  readonly origem_id?: string;
};

const ORIGEM_DA_RESPOSTA_DO_SUPORTE = 'resposta_do_suporte';

function chamadoDoAviso(linha: LinhaDoAviso): { readonly chamadoId?: string } {
  return linha.origem === ORIGEM_DA_RESPOSTA_DO_SUPORTE && linha.origem_id !== undefined
    ? { chamadoId: linha.origem_id }
    : {};
}

function gravidadeDoAviso(gravidade: string): AvisoDaCentral['gravidade'] {
  if (gravidade === 'danger' || gravidade === 'conflict' || gravidade === 'warning') return gravidade;
  return 'info';
}

export function avisosDaPessoa(linhas: ReadonlyArray<LinhaDoAviso>): NotificacoesDoConsultor {
  const formato = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: FUSO_DA_MAXIMA,
  });
  return {
    origem: 'banco',
    avisos: linhas.map((linha) => ({
      id: linha.id,
      gravidade: gravidadeDoAviso(linha.gravidade),
      titulo: linha.titulo,
      texto: linha.texto,
      quando: formato.format(Date.parse(linha.criado_em)),
      lida: linha.lida_em === null ? 'nao' : 'sim',
      ...chamadoDoAviso(linha),
    })),
  };
}

export function perfilDaPessoa(nome: string, papeis: ReadonlyArray<string>): PerfilDoConsultor {
  const iniciais = nome
    .split(/\s+/)
    .filter((parte) => parte !== '')
    .map((parte) => parte.charAt(0).toUpperCase());
  return {
    origem: 'banco',
    nome,
    iniciais: `${iniciais[0] ?? ''}${iniciais.length > 1 ? (iniciais.at(-1) ?? '') : ''}`,
    funcao: papeis.map((papel) => FUNCAO_DO_PAPEL[papel] ?? papel).join(' · ') || 'Sem papel na Máxima',
    pendentes: null,
  };
}

export type LinhasDaBusca = {
  readonly clientes: ReadonlyArray<Nomeado>;
  readonly fazendas: ReadonlyArray<
    Nomeado & { readonly cliente_id: string; readonly municipio: string | null; readonly uf: string | null }
  >;
  readonly lotes: ReadonlyArray<Nomeado & { readonly fazenda_id: string; readonly codigo: string }>;
  readonly pastos: ReadonlyArray<Nomeado & { readonly fazenda_id: string }>;
};

export function resultadosDaBusca(linhas: LinhasDaBusca): ReadonlyArray<ResultadoDeBusca> {
  const fazendaDe = (id: string) => nomeDe(linhas.fazendas, id);
  const local = (fazenda: LinhasDaBusca['fazendas'][number]) =>
    fazenda.municipio === null ? '' : ` · ${fazenda.municipio}${fazenda.uf === null ? '' : `, ${fazenda.uf}`}`;
  return [
    ...linhas.clientes.map((cliente): ResultadoDeBusca => ({
      id: cliente.id,
      tipo: 'cliente',
      titulo: cliente.nome,
      contexto: `Cliente · ${String(linhas.fazendas.filter((fazenda) => fazenda.cliente_id === cliente.id).length)} fazenda(s)`,
    })),
    ...linhas.fazendas.map((fazenda): ResultadoDeBusca => ({
      id: fazenda.id,
      tipo: 'fazenda',
      titulo: fazenda.nome,
      contexto: `${nomeDe(linhas.clientes, fazenda.cliente_id)}${local(fazenda)}`,
    })),
    ...linhas.lotes.map((lote): ResultadoDeBusca => ({
      id: lote.id,
      tipo: 'lote',
      titulo: `Lote ${lote.nome}`,
      contexto: `${fazendaDe(lote.fazenda_id)} · ${lote.codigo}`,
    })),
    ...linhas.pastos.map((pasto): ResultadoDeBusca => ({
      id: pasto.id,
      tipo: 'pasto',
      titulo: `Pasto ${pasto.nome}`,
      contexto: fazendaDe(pasto.fazenda_id),
    })),
  ];
}
