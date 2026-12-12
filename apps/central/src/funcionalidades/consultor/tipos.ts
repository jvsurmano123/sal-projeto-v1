import type { CategoriaDaDespesa, ItemDoMinimoParaAbrirFazenda, SituacaoDaDespesa } from '@central/dominio';
import type { TipoDaBuscaNaCentral } from '@central/dominio';

export type OrigemDosDados = 'banco' | 'exemplo';

export type OpcaoComId = { readonly id: string; readonly nome: string };

export type TipoDeDespesa = 'Km (odômetro)' | 'Pedágio' | 'Hospedagem' | 'Alimentação' | 'Outra';

export type ClienteDaDespesa = { readonly id: string; readonly nome: string };

export type ParteDaDespesa = {
  readonly id: string | null;
  readonly clienteId: string;
  readonly cliente: string;
  readonly valor: number;
  readonly repassar: boolean;
};

export type LancamentoDeDespesa = {
  readonly id: string;
  readonly dia: string;
  readonly diaIso: string;
  readonly visitaId: string | null;
  readonly visita: string;
  readonly tipo: TipoDeDespesa;
  readonly categoria: CategoriaDaDespesa;
  readonly detalhe: string;
  readonly km: number;
  readonly fotos: number;
  readonly valor: number | null;
  readonly situacao: SituacaoDaDespesa;
  readonly motivo: string | null;
  readonly fotoRef: string | null;
  readonly semComprovante: boolean;
  readonly motivoSemComprovante: string | null;
  readonly repassar: boolean;
  readonly valorPorKm: number | null;
  readonly motivoDoAjuste: string | null;
  readonly partes: ReadonlyArray<ParteDaDespesa>;
};

export type EnvioDoMes = { readonly situacao: 'aberto' | 'enviado'; readonly enviadoEm: string | null };

export type VisitaDaDespesa = {
  readonly id: string;
  readonly rotulo: string;
  readonly dia: string;
  readonly clienteId: string | null;
  readonly cliente: string;
  readonly km: number | null;
  readonly fotoCaminho: string | null;
};

export type TotaisDasDespesas = {
  readonly km: number;
  readonly valor: number;
  readonly semComprovante: number;
  readonly repassado: number;
  readonly absorvido: number;
  readonly aprovado: number;
};

export type DespesasDoMes = {
  readonly origem: OrigemDosDados;
  readonly mes: string;
  readonly mesIso: string;
  readonly hoje: string;
  readonly envio: EnvioDoMes;
  readonly valorPorKm: number | null;
  readonly visitas: ReadonlyArray<VisitaDaDespesa>;
  readonly clientes: ReadonlyArray<ClienteDaDespesa>;
  readonly lancamentos: ReadonlyArray<LancamentoDeDespesa>;
  readonly totais: TotaisDasDespesas;
};

export type ModuloDaTrilha = {
  readonly id: string;
  readonly titulo: string;
  readonly detalhe: string;
  readonly situacao: 'concluido' | 'andamento' | 'novo';
};

export type MaterialDeApoio = {
  readonly id: string;
  readonly titulo: string;
  readonly tipo: string;
  readonly origem: string;
};

export type CasoRecente = {
  readonly id: string;
  readonly titulo: string;
  readonly resumo: string;
  readonly data: string;
};

export type TrilhaDoConsultor = {
  readonly origem: OrigemDosDados;
  readonly titulo: string;
  readonly versaoId: string | null;
  readonly modulos: ReadonlyArray<ModuloDaTrilha>;
};

export type ConhecimentoDoConsultor = {
  readonly materiais: ReadonlyArray<MaterialDeApoio>;
  readonly casos: ReadonlyArray<CasoRecente>;
};

export type FonteDaResposta = { readonly id: string; readonly rotulo: string; readonly detalhe: string };

export type ConversaDoAssistente = {
  readonly contexto: string;
  readonly cotaUsada: number;
  readonly cotaTotal: number;
  readonly renovaEm: string;
  readonly pergunta: string;
  readonly resposta: ReadonlyArray<string>;
  readonly fontes: ReadonlyArray<FonteDaResposta>;
  readonly acaoSugerida: { readonly titulo: string; readonly detalhes: string };
  readonly perguntasProntas: ReadonlyArray<string>;
};

export type TipoDeResultado = TipoDaBuscaNaCentral;

export type ResultadoDeBusca = {
  readonly id: string;
  readonly tipo: TipoDeResultado;
  readonly titulo: string;
  readonly contexto: string;
  readonly fazendaId: string | null;
};

export type PedidoDaBusca = {
  readonly termo: string;
  readonly tipos: ReadonlyArray<TipoDeResultado>;
  readonly deslocamento: number;
};

export type BuscaDoConsultor = {
  readonly origem: OrigemDosDados;
  readonly resultados: ReadonlyArray<ResultadoDeBusca>;
  readonly total: number;
};

export type GravidadeDoAviso = 'danger' | 'conflict' | 'warning' | 'info';

export type AvisoDaCentral = {
  readonly id: string;
  readonly gravidade: GravidadeDoAviso;
  readonly titulo: string;
  readonly texto: string;
  readonly quando: string;
  readonly lida: 'sim' | 'nao';
};

export type NotificacoesDoConsultor = {
  readonly origem: OrigemDosDados;
  readonly avisos: ReadonlyArray<AvisoDaCentral>;
};

export type LinhaDaPrevisao = {
  readonly id: string;
  readonly cliente: string;
  readonly nucleo: string | null;
  readonly quilos: ReadonlyArray<number>;
  readonly sacos: ReadonlyArray<number> | null;
  readonly situacao: 'real' | 'estimada' | 'sem_plano';
};

export type PrevisaoDeNucleoDaCarteira = {
  readonly origem: OrigemDosDados;
  readonly meses: ReadonlyArray<string>;
  readonly pesoDoSacoKg: number | null;
  readonly linhas: ReadonlyArray<LinhaDaPrevisao>;
};

export type DocumentoJaCadastrado = {
  readonly documento: string;
  readonly cliente: string;
  readonly consultor: string;
};

export type OpcaoDeFrequencia = { readonly valor: string; readonly rotulo: string };

export type CadastroDeClientes = {
  readonly origem: OrigemDosDados;
  readonly jaCadastrados: ReadonlyArray<DocumentoJaCadastrado>;
  readonly frequencias: ReadonlyArray<OpcaoDeFrequencia>;
};

export type PastoDaImplantacao = {
  readonly id: string;
  readonly nome: string;
  readonly retiro: string;
  readonly areaHa: number | null;
  readonly capacidadeUa: number | null;
};

export type LinhaDaComposicaoNaImplantacao = {
  readonly id: string;
  readonly categoria: string;
  readonly cabecas: number;
  readonly era: string;
  readonly eraEstimada: boolean;
  readonly raca: string;
};

export type LoteDaImplantacao = {
  readonly id: string;
  readonly nome: string;
  readonly pasto: string;
  readonly composicao: ReadonlyArray<LinhaDaComposicaoNaImplantacao>;
};

export type ItemDoMinimo = { readonly id: string; readonly rotulo: string; readonly feito: 'sim' | 'nao' | 'pulado' };

export type CochoDaImplantacao = {
  readonly id: string;
  readonly nome: string;
  readonly pasto: string;
  readonly principal: boolean;
};

export type DonoDaImplantacao = {
  readonly nome: string;
  readonly situacao: 'convidado' | 'ativo';
};

export type InsumoDaImplantacao = {
  readonly id: string;
  readonly nome: string;
  readonly saldoInicial: number | null;
};

export type AberturaDaImplantacao = { readonly abertaEm: string; readonly abertaPor: string };

export type ImplantacaoDaFazenda = {
  readonly origem: OrigemDosDados;
  readonly fazendaId: string;
  readonly fazenda: string;
  readonly retiros: ReadonlyArray<OpcaoComId>;
  readonly pastos: ReadonlyArray<PastoDaImplantacao>;
  readonly lotes: ReadonlyArray<LoteDaImplantacao>;
  readonly categorias: ReadonlyArray<OpcaoComId>;
  readonly racas: ReadonlyArray<OpcaoComId>;
  readonly cochos: ReadonlyArray<CochoDaImplantacao>;
  readonly insumos: ReadonlyArray<InsumoDaImplantacao>;
  readonly convidados: ReadonlyArray<string>;
  readonly donos: ReadonlyArray<DonoDaImplantacao>;
  readonly fuso: string;
  readonly abertura: AberturaDaImplantacao | null;
  readonly faltas: ReadonlyArray<ItemDoMinimoParaAbrirFazenda>;
  readonly minimo: ReadonlyArray<ItemDoMinimo>;
};

export type PerguntaDeAjuda = { readonly pergunta: string; readonly resposta: string };

export type TemaDeAjuda = {
  readonly id: string;
  readonly titulo: string;
  readonly soOnline: 'sim' | 'nao';
  readonly perguntas: ReadonlyArray<PerguntaDeAjuda>;
};

export type AjudaDoConsultor = {
  readonly origem: OrigemDosDados;
  readonly temas: ReadonlyArray<TemaDeAjuda>;
  readonly contato: string;
};

export type PerfilDoConsultor = {
  readonly origem: OrigemDosDados;
  readonly nome: string;
  readonly iniciais: string;
  readonly funcao: string;
  readonly pendentes: number | null;
};

export type AgenteConectado = {
  readonly id: string;
  readonly nome: string;
  readonly desde: string;
  readonly ultimoUso: string;
  readonly permissoes: ReadonlyArray<string>;
  readonly acoes: number;
};
