import type {
  AcaoAbertaParaSaude,
  AcaoParaAlerta,
  AlertaAbertoParaSaude,
  AlertaEsperado,
  CategoriaSemPlanoNoPan,
  DiaDaFazenda,
  AlertaVigente,
  EntregasParaAlerta,
  EstoqueParaAlerta,
  FatoDeAvisoDoMotor,
  ClienteDoNps,
  Fuso,
  IndicadorRealizado,
  Instante,
  LimitesDosAlertas,
  MorteParaAlerta,
  PadraoDaSaude,
  RotinaParaAlerta,
  Resultado,
  SanidadeParaAlerta,
  SaudeDoCliente,
  TransferenciaPendenteNoMotor,
  UltimoLancamentoDoCampo,
} from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type { Leitura, Relogio } from '../compartilhado/portas.ts';

export type FazendaDoMotor = {
  readonly id: string;
  readonly clienteId: string;
  readonly fuso: Fuso;
  readonly ativa: boolean;
};

export type FatoDeAvisoGravado = FatoDeAvisoDoMotor & { readonly fazendaId: string };

export type FontesDosAlertas = {
  readonly mortes: ReadonlyArray<MorteParaAlerta>;
  readonly rebanho: number;
  readonly estoques: ReadonlyArray<EstoqueParaAlerta>;
  readonly sanidades: ReadonlyArray<SanidadeParaAlerta>;
  readonly categoriasSemPlanoNoPan: ReadonlyArray<CategoriaSemPlanoNoPan>;
  readonly limites: LimitesDosAlertas | null;
  readonly rotina: RotinaParaAlerta;
  readonly entregas?: EntregasParaAlerta | null;
};

export type LeitorDaFazendaDoMotor = {
  readonly ler: (fazendaId: string) => Leitura<FazendaDoMotor | null>;
  readonly lerUltimoLancamentoEm: (fazendaId: string) => Leitura<UltimoLancamentoDoCampo>;
  readonly lerAcoesAbertas: (fazendaId: string) => Leitura<ReadonlyArray<AcaoParaAlerta>>;
  readonly lerTransferenciasPendentes: (fazendaId: string) => Leitura<ReadonlyArray<TransferenciaPendenteNoMotor>>;
  readonly lerFontesDosAlertas: (fazendaId: string, hoje: DiaDaFazenda) => Leitura<FontesDosAlertas>;
};

export type RepositorioDosAlertasDoMotor = {
  readonly lerAbertos: (fazendaId: string) => Leitura<ReadonlyArray<AlertaVigente>>;
  readonly abrir: (
    fazendaId: string,
    abertoEm: Instante,
    alertas: ReadonlyArray<AlertaEsperado>,
  ) => Promise<Resultado<number, FalhaDeConexao>>;
  readonly fechar: (ids: ReadonlyArray<string>) => Promise<Resultado<number, FalhaDeConexao>>;
};

export type RepositorioDosFatosDeAviso = {
  readonly registrar: (fatos: ReadonlyArray<FatoDeAvisoGravado>) => Promise<Resultado<number, FalhaDeConexao>>;
};

export type LeitorDoNps = {
  readonly temRespostaDoTrimestre: (clienteId: string, trimestre: string) => Leitura<boolean>;
  readonly lerCliente: (clienteId: string) => Leitura<ClienteDoNps | null>;
};

export type DependenciasDoMotorDeDerivados = {
  readonly fazenda: LeitorDaFazendaDoMotor;
  readonly alertas: RepositorioDosAlertasDoMotor;
  readonly fatos: RepositorioDosFatosDeAviso;
  readonly nps: LeitorDoNps;
  readonly saude: {
    readonly fonte: LeitorDaSaudeDoMotor;
    readonly registro: RepositorioDaSaude;
  };
  readonly relogio: Relogio;
};

export type FontesDaSaude = {
  readonly primeiroLancamentoEm: DiaDaFazenda | null;
  readonly alertasAbertos: ReadonlyArray<AlertaAbertoParaSaude>;
  readonly acoesAbertas: ReadonlyArray<AcaoAbertaParaSaude>;
  readonly indicadores: ReadonlyArray<IndicadorRealizado>;
  readonly notaDoNps: number | null;
};

export type LeitorDaSaudeDoMotor = {
  readonly lerPadrao: () => Leitura<PadraoDaSaude>;
  readonly lerFontes: (fazenda: FazendaDoMotor, hoje: DiaDaFazenda) => Leitura<FontesDaSaude>;
};

export type SaudeGravada = SaudeDoCliente & {
  readonly fazendaId: string;
  readonly clienteId: string;
  readonly calculadoEm: Instante;
  readonly assinatura: string;
  readonly mudouParaOConsultor: boolean;
};

export type RepositorioDaSaude = {
  readonly lerAssinatura: (fazendaId: string) => Leitura<string | null>;
  readonly gravar: (saude: SaudeGravada) => Promise<Resultado<number, FalhaDeConexao>>;
};
