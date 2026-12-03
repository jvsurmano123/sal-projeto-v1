export type LancamentoDeDespesa = {
  readonly id: string;
  readonly dia: string;
  readonly visita: string;
  readonly tipo: 'Km (odômetro)' | 'Pedágio' | 'Hospedagem' | 'Alimentação';
  readonly detalhe: string;
  readonly km: number;
  readonly fotos: number;
  readonly valor: number;
};

export type DespesasDoMes = {
  readonly mes: string;
  readonly prazoDeEnvio: string;
  readonly aprovador: string;
  readonly mesAnterior: string;
  readonly valorPorKm: number;
  readonly lancamentos: ReadonlyArray<LancamentoDeDespesa>;
};

export type ModuloDaTrilha = {
  readonly id: string;
  readonly titulo: string;
  readonly minutos: number;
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

export type ConhecimentoDoConsultor = {
  readonly trilha: string;
  readonly modulos: ReadonlyArray<ModuloDaTrilha>;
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

export type TipoDeResultado = 'cliente' | 'fazenda' | 'lote' | 'pasto' | 'entrega' | 'documento';

export type ResultadoDeBusca = {
  readonly id: string;
  readonly tipo: TipoDeResultado;
  readonly titulo: string;
  readonly contexto: string;
};

export type GravidadeDoAviso = 'danger' | 'conflict' | 'warning' | 'info';

export type AvisoDaCentral = {
  readonly id: string;
  readonly gravidade: GravidadeDoAviso;
  readonly titulo: string;
  readonly texto: string;
  readonly quando: string;
};

export type CanalDeAviso = { readonly id: string; readonly rotulo: string; readonly ligado: 'sim' | 'nao' };

export type NotificacoesDoConsultor = {
  readonly avisos: ReadonlyArray<AvisoDaCentral>;
  readonly canais: ReadonlyArray<CanalDeAviso>;
};

export type LinhaDaPrevisao = {
  readonly cliente: string;
  readonly nucleo: string | null;
  readonly sacos: ReadonlyArray<number>;
  readonly situacao: 'real' | 'estimada';
};

export type PrevisaoDeNucleoDaCarteira = {
  readonly meses: ReadonlyArray<string>;
  readonly pesoDoSacoKg: number;
  readonly linhas: ReadonlyArray<LinhaDaPrevisao>;
};

export type DocumentoJaCadastrado = {
  readonly documento: string;
  readonly cliente: string;
  readonly consultor: string;
};

export type OpcaoDeFrequencia = { readonly valor: string; readonly rotulo: string };

export type CadastroDeClientes = {
  readonly jaCadastrados: ReadonlyArray<DocumentoJaCadastrado>;
  readonly frequencias: ReadonlyArray<OpcaoDeFrequencia>;
};

export type PastoDaImplantacao = {
  readonly id: string;
  readonly nome: string;
  readonly retiro: string;
  readonly areaHa: number;
  readonly capacidadeUa: number;
};

export type LoteDaImplantacao = {
  readonly id: string;
  readonly nome: string;
  readonly cabecas: number;
  readonly pasto: string;
  readonly categoria: string;
};

export type ItemDoMinimo = { readonly id: string; readonly rotulo: string; readonly feito: 'sim' | 'nao' | 'pulado' };

export type ImplantacaoDaFazenda = {
  readonly fazenda: string;
  readonly retiros: ReadonlyArray<string>;
  readonly pastos: ReadonlyArray<PastoDaImplantacao>;
  readonly lotes: ReadonlyArray<LoteDaImplantacao>;
  readonly categorias: ReadonlyArray<string>;
  readonly convidados: ReadonlyArray<string>;
  readonly minimo: ReadonlyArray<ItemDoMinimo>;
};

export type PerguntaDeAjuda = { readonly pergunta: string; readonly resposta: string };

export type TemaDeAjuda = {
  readonly id: string;
  readonly titulo: string;
  readonly soOnline: 'sim' | 'nao';
  readonly perguntas: ReadonlyArray<PerguntaDeAjuda>;
};

export type AjudaDoConsultor = { readonly temas: ReadonlyArray<TemaDeAjuda>; readonly contato: string };

export type PerfilDoConsultor = {
  readonly nome: string;
  readonly iniciais: string;
  readonly funcao: string;
  readonly pendentes: number;
};

export type AgenteConectado = {
  readonly id: string;
  readonly nome: string;
  readonly desde: string;
  readonly ultimoUso: string;
  readonly permissoes: ReadonlyArray<string>;
  readonly acoes: number;
};
