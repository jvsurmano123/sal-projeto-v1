import {
  sucesso,
  type AcaoParaAlerta,
  type AlertaEsperado,
  type AlertaVigente,
  type Instante,
  type Resultado,
  type TransferenciaPendenteNoMotor,
} from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type {
  DependenciasDoMotorDeDerivados,
  FatoDeAvisoGravado,
  FazendaDoMotor,
  FontesDosAlertas,
} from '../derivados/portas.ts';

export type DadosDoMotorEmMemoria = {
  readonly agora: Instante;
  readonly fazenda: FazendaDoMotor | null;
  readonly ultimoLancamentoEm: Instante | null;
  readonly acoes: ReadonlyArray<AcaoParaAlerta>;
  readonly transferencias: ReadonlyArray<TransferenciaPendenteNoMotor>;
  readonly npsDoTrimestre: 'respondida' | 'sem_resposta';
  readonly npsPodeLembrar?: { readonly primeiraFazendaId: string } | null;
  readonly fontes?: FontesDosAlertas;
};

const FONTES_VAZIAS: FontesDosAlertas = {
  mortes: [],
  rebanho: 0,
  estoques: [],
  sanidades: [],
  categoriasSemPlanoNoPan: [],
  limites: null,
};

type AlertaGuardado = AlertaVigente & { situacao: 'aberto' | 'fechado' };

function chaveDoAlerta(alerta: { readonly tipo: string; readonly origemId: string | null }): string {
  return `${alerta.tipo}:${alerta.origemId ?? ''}`;
}

function chaveDoFato(fato: FatoDeAvisoGravado): string {
  return `${fato.tipo}:${fato.ocorrencia}`;
}

class MotorDeDerivadosEmMemoria {
  readonly alertas: AlertaGuardado[] = [];
  readonly fatos = new Map<string, FatoDeAvisoGravado>();
  readonly escritas: string[] = [];
  private readonly conteudo: DadosDoMotorEmMemoria;
  private proximoAlerta = 1;

  constructor(inicial: DadosDoMotorEmMemoria) {
    this.conteudo = { ...inicial };
  }

  trocar(mudanca: Partial<DadosDoMotorEmMemoria>): void {
    Object.assign(this.conteudo, mudanca);
  }

  portas(): DependenciasDoMotorDeDerivados {
    return {
      fazenda: {
        ler: () => Promise.resolve(sucesso(this.conteudo.fazenda)),
        lerUltimoLancamentoEm: () => Promise.resolve(sucesso(this.conteudo.ultimoLancamentoEm)),
        lerAcoesAbertas: () => Promise.resolve(sucesso(this.conteudo.acoes)),
        lerTransferenciasPendentes: () => Promise.resolve(sucesso(this.conteudo.transferencias)),
        lerFontesDosAlertas: () => Promise.resolve(sucesso(this.conteudo.fontes ?? FONTES_VAZIAS)),
      },
      alertas: {
        lerAbertos: () => Promise.resolve(sucesso(this.lerAbertos())),
        abrir: (fazendaId, abertoEm, esperados) => this.abrir({ fazendaId, abertoEm, esperados }),
        fechar: (ids) => this.fechar(ids),
      },
      fatos: { registrar: (novos) => this.registrar(novos) },
      nps: {
        temRespostaDoTrimestre: () => Promise.resolve(sucesso(this.conteudo.npsDoTrimestre === 'respondida')),
        podeLembrar: () =>
          Promise.resolve(
            sucesso(
              this.conteudo.npsPodeLembrar === undefined
                ? { primeiraFazendaId: this.conteudo.fazenda?.id ?? 'fazenda-1' }
                : this.conteudo.npsPodeLembrar,
            ),
          ),
      },
      relogio: { agora: () => this.conteudo.agora },
    };
  }

  private lerAbertos(): ReadonlyArray<AlertaVigente> {
    return this.alertas
      .filter((alerta) => alerta.situacao === 'aberto')
      .map((alerta) => ({ id: alerta.id, tipo: alerta.tipo, origemId: alerta.origemId }));
  }

  private abrir({
    fazendaId,
    esperados,
  }: {
    readonly fazendaId: string;
    readonly abertoEm: Instante;
    readonly esperados: ReadonlyArray<AlertaEsperado>;
  }): Promise<Resultado<number, FalhaDeConexao>> {
    const abertos = esperados.filter(
      (esperado) =>
        !this.alertas.some(
          (alerta) => alerta.situacao === 'aberto' && chaveDoAlerta(alerta) === chaveDoAlerta(esperado),
        ),
    );
    for (const esperado of abertos) {
      this.alertas.push({
        id: `alerta-${String(this.proximoAlerta)}`,
        tipo: esperado.tipo,
        origemId: esperado.origemId,
        situacao: 'aberto',
      });
      this.proximoAlerta += 1;
    }
    if (abertos.length > 0) this.escritas.push(`abrir:${fazendaId}:${String(abertos.length)}`);
    return Promise.resolve(sucesso(abertos.length));
  }

  private fechar(ids: ReadonlyArray<string>): Promise<Resultado<number, FalhaDeConexao>> {
    let fechados = 0;
    for (const alerta of this.alertas) {
      if (alerta.situacao === 'aberto' && ids.includes(alerta.id)) {
        alerta.situacao = 'fechado';
        fechados += 1;
      }
    }
    if (fechados > 0) this.escritas.push(`fechar:${String(fechados)}`);
    return Promise.resolve(sucesso(fechados));
  }

  private registrar(novos: ReadonlyArray<FatoDeAvisoGravado>): Promise<Resultado<number, FalhaDeConexao>> {
    let registrados = 0;
    for (const fato of novos) {
      const chave = chaveDoFato(fato);
      if (this.fatos.has(chave)) continue;
      this.fatos.set(chave, fato);
      registrados += 1;
    }
    if (registrados > 0) this.escritas.push(`fatos:${String(registrados)}`);
    return Promise.resolve(sucesso(registrados));
  }
}

export function criarMotorDeDerivadosEmMemoria(inicial: DadosDoMotorEmMemoria) {
  const motor = new MotorDeDerivadosEmMemoria(inicial);
  return {
    portas: motor.portas(),
    alertas: motor.alertas,
    fatos: motor.fatos,
    escritas: motor.escritas,
    trocar: (mudanca: Partial<DadosDoMotorEmMemoria>) => {
      motor.trocar(mudanca);
    },
  };
}
