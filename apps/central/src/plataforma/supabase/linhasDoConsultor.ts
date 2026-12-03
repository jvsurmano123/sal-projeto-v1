import type { CategoriaDaDespesa, DespesaDoConsultor } from '@central/dominio';
import type {
  AvisoDaCentral,
  DespesasDoMes,
  LancamentoDeDespesa,
  NotificacoesDoConsultor,
  PerfilDoConsultor,
  ResultadoDeBusca,
} from '../../funcionalidades/consultor/tipos.ts';

const FUSO_DA_MAXIMA = 'America/Cuiaba';

const ROTULO_DA_CATEGORIA: Readonly<Record<CategoriaDaDespesa, LancamentoDeDespesa['tipo']>> = {
  km: 'Km (odômetro)',
  pedagio: 'Pedágio',
  hospedagem: 'Hospedagem',
  alimentacao: 'Alimentação',
  outra: 'Outra',
};

const FUNCAO_DO_PAPEL: Readonly<Record<string, string>> = {
  consultor: 'Consultor',
  gestor: 'Gestor da região',
  diretoria: 'Diretoria',
  diretoria_tecnica: 'Diretoria técnica',
};

export const CANAIS_DE_AVISO: NotificacoesDoConsultor['canais'] = [
  { id: 'app', rotulo: 'Avisos dentro da Central', ligado: 'sim' },
  { id: 'push', rotulo: 'Aviso no celular', ligado: 'nao' },
  { id: 'whatsapp', rotulo: 'WhatsApp', ligado: 'nao' },
];

type Nomeado = { readonly id: string; readonly nome: string };

export type VisitaDoMes = {
  readonly id: string;
  readonly fazenda_id: string;
  readonly dia: string;
  readonly km_inicial: number | null;
  readonly km_final: number | null;
  readonly situacao: string;
};

export type LinhasDasDespesas = {
  readonly hoje: string;
  readonly despesas: ReadonlyArray<DespesaDoConsultor>;
  readonly visitas: ReadonlyArray<VisitaDoMes>;
  readonly fazendas: ReadonlyArray<Nomeado>;
};

export function diaCurto(dia: string): string {
  return `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
}

export function nomeDoMes(dia: string): string {
  const formato = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return formato.format(Date.parse(`${dia.slice(0, 7)}-01T12:00:00Z`));
}

function nomeDe(lista: ReadonlyArray<Nomeado>, id: string): string {
  return lista.find((item) => item.id === id)?.nome ?? 'fazenda sem acesso';
}

function kmDaVisita(visita: VisitaDoMes, rotulo: string): LancamentoDeDespesa | null {
  if (visita.situacao !== 'concluida' || visita.km_inicial === null || visita.km_final === null) return null;
  const km = visita.km_final - visita.km_inicial;
  return {
    id: `visita-${visita.id}`,
    dia: diaCurto(visita.dia),
    visita: rotulo,
    tipo: 'Km (odômetro)',
    detalhe: `${String(visita.km_inicial)} → ${String(visita.km_final)} · ${String(km)} km`,
    km,
    fotos: 0,
    valor: null,
  };
}

export function despesasDoMes(linhas: LinhasDasDespesas): DespesasDoMes {
  const visitas = linhas.visitas.map((visita) => ({
    id: visita.id,
    rotulo: `${nomeDe(linhas.fazendas, visita.fazenda_id)} · ${diaCurto(visita.dia)}`,
  }));
  const rotuloDa = (id: string | null) => visitas.find((visita) => visita.id === id)?.rotulo ?? 'Sem visita';
  const lancadas: ReadonlyArray<LancamentoDeDespesa> = linhas.despesas
    .filter((despesa) => despesa.situacao === 'lancada')
    .map((despesa) => ({
      id: despesa.id,
      dia: diaCurto(despesa.dia),
      visita: rotuloDa(despesa.visitaId),
      tipo: ROTULO_DA_CATEGORIA[despesa.categoria],
      detalhe: despesa.detalhe,
      km: despesa.km ?? 0,
      fotos: despesa.fotoRef === null ? 0 : 1,
      valor: despesa.valor,
    }));
  const doOdometro = linhas.visitas.flatMap((visita) => kmDaVisita(visita, rotuloDa(visita.id)) ?? []);
  return {
    origem: 'banco',
    mes: nomeDoMes(linhas.hoje),
    hoje: linhas.hoje,
    envio: null,
    valorPorKm: null,
    visitas,
    lancamentos: [...doOdometro, ...lancadas].toSorted((a, b) => b.dia.localeCompare(a.dia)),
  };
}

export type LinhaDoAviso = {
  readonly id: string;
  readonly gravidade: string;
  readonly titulo: string;
  readonly texto: string;
  readonly criado_em: string;
  readonly lida_em: string | null;
};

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
    canais: CANAIS_DE_AVISO,
    avisos: linhas.map((linha) => ({
      id: linha.id,
      gravidade: gravidadeDoAviso(linha.gravidade),
      titulo: linha.titulo,
      texto: linha.texto,
      quando: formato.format(Date.parse(linha.criado_em)),
      lida: linha.lida_em === null ? 'nao' : 'sim',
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
