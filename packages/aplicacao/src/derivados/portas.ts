import type {
  AcaoParaAlerta,
  AlertaEsperado,
  CategoriaSemPlanoNoPan,
  DiaDaFazenda,
  AlertaVigente,
  EstoqueParaAlerta,
  FatoDeAvisoDoMotor,
  Fuso,
  Instante,
  LimitesDosAlertas,
  MorteParaAlerta,
  Resultado,
  SanidadeParaAlerta,
  TransferenciaPendenteNoMotor,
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
};

export type LeitorDaFazendaDoMotor = {
  readonly ler: (fazendaId: string) => Leitura<FazendaDoMotor | null>;
  readonly lerUltimoLancamentoEm: (fazendaId: string) => Leitura<Instante | null>;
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
  readonly podeLembrar: (
    clienteId: string,
    inicioDoTrimestre: DiaDaFazenda,
  ) => Leitura<{ readonly primeiraFazendaId: string } | null>;
};

export type DependenciasDoMotorDeDerivados = {
  readonly fazenda: LeitorDaFazendaDoMotor;
  readonly alertas: RepositorioDosAlertasDoMotor;
  readonly fatos: RepositorioDosFatosDeAviso;
  readonly nps: LeitorDoNps;
  readonly relogio: Relogio;
};
