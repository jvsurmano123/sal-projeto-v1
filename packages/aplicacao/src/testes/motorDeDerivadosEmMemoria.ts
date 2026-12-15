import {
  sucesso,
  type AcaoParaAlerta,
  type AlertaEsperado,
  type AlertaVigente,
  type IndicadorRealizado,
  type Instante,
  type Resultado,
  type TransferenciaPendenteNoMotor,
  type ClienteDoNps,
  FUSO_UTC,
  SEM_LIMITES_DA_ROTINA,
  paraInstante,
  ultimoLancamentoDoCampo,
  type EventoDoCampoParaUltimoLancamento,
  type PadraoDaSaude,
  type UltimoLancamentoDoCampo,
} from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type {
  DependenciasDoMotorDeDerivados,
  FatoDeAvisoGravado,
  FazendaDoMotor,
  FontesDosAlertas,
} from '../derivados/portas.ts';
import { SaudeEmMemoria } from './saudeEmMemoria.ts';

export type DadosDoMotorEmMemoria = {
  readonly agora: Instante;
  readonly fazenda: FazendaDoMotor | null;
  readonly ultimoLancamentoEm: Instante | null;
  readonly primeiroLancamentoEm?: Instante | null;
  readonly acoes: ReadonlyArray<AcaoParaAlerta>;
  readonly transferencias: ReadonlyArray<TransferenciaPendenteNoMotor>;
  readonly npsDoTrimestre: 'respondida' | 'sem_resposta';
  readonly npsRespostas?: ReadonlyArray<string>;
  readonly npsCliente?: ClienteDoNps | null;
  readonly fontes?: FontesDosAlertas;
  readonly eventosDoCampo?: Readonly<Record<string, ReadonlyArray<EventoDoCampoParaUltimoLancamento>>>;
  readonly indicadores?: ReadonlyArray<IndicadorRealizado>;
  readonly notaDoNps?: number | null;
  readonly padraoDaSaude?: PadraoDaSaude;
};

const FONTES_VAZIAS: FontesDosAlertas = {
  mortes: [],
  rebanho: 0,
  estoques: [],
  sanidades: [],
  categoriasSemPlanoNoPan: [],
  limites: null,
  rotina: { contrato: null, ultimaVisitaConcluida: null, limites: SEM_LIMITES_DA_ROTINA },
};

type AlertaGuardado = AlertaVigente & {
  situacao: 'aberto' | 'tratado' | 'fechado';
  gravidade: 'critico' | 'atencao';
};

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
  readonly saudeEmMemoria: SaudeEmMemoria;
  private readonly conteudo: DadosDoMotorEmMemoria;
  private proximoAlerta = 1;

  constructor(inicial: DadosDoMotorEmMemoria) {
    this.conteudo = { ...inicial };
    this.saudeEmMemoria = new SaudeEmMemoria(
      () => this.conteudo,
      () => this.abertosParaSaude(),
    );
  }

  trocar(mudanca: Partial<DadosDoMotorEmMemoria>): void {
    Object.assign(this.conteudo, mudanca);
  }

  portas(): DependenciasDoMotorDeDerivados {
    return {
      fazenda: {
        ler: (fazendaId) =>
          Promise.resolve(sucesso(this.conteudo.fazenda?.id === fazendaId ? this.conteudo.fazenda : null)),
        lerUltimoLancamentoEm: (fazendaId) => Promise.resolve(sucesso(this.ultimoLancamentoEm(fazendaId))),
        lerAcoesAbertas: () =>
          Promise.resolve(sucesso(this.conteudo.acoes.filter((acao) => acao.situacao === 'aberta'))),
        lerTransferenciasPendentes: () => Promise.resolve(sucesso(this.conteudo.transferencias)),
        lerFontesDosAlertas: () => Promise.resolve(sucesso(this.conteudo.fontes ?? FONTES_VAZIAS)),
      },
      alertas: this.portasDosAlertas(),
      fatos: { registrar: (novos) => this.registrar(novos) },
      nps: this.portasDoNps(),
      saude: this.saudeEmMemoria.portas(),
      relogio: { agora: () => this.conteudo.agora },
    };
  }

  private ultimoLancamentoEm(fazendaId: string): UltimoLancamentoDoCampo {
    const eventos = this.conteudo.eventosDoCampo;
    if (eventos === undefined) {
      return { em: this.conteudo.ultimoLancamentoEm, temEventos: this.conteudo.ultimoLancamentoEm !== null };
    }
    const doCampo = eventos[fazendaId] ?? [];
    return { em: ultimoLancamentoDoCampo(doCampo), temEventos: doCampo.length > 0 };
  }

  private abertosParaSaude() {
    return this.alertas
      .filter((alerta) => alerta.situacao !== 'fechado')
      .map((alerta) => ({ gravidade: alerta.gravidade }));
  }

  private portasDosAlertas(): DependenciasDoMotorDeDerivados['alertas'] {
    return {
      lerAbertos: () => Promise.resolve(sucesso(this.lerAbertos())),
      abrir: (fazendaId, abertoEm, esperados) => this.abrir({ fazendaId, abertoEm, esperados }),
      fechar: (ids) => this.fechar(ids),
    };
  }

  private portasDoNps(): DependenciasDoMotorDeDerivados['nps'] {
    return {
      temRespostaDoTrimestre: (_clienteId, trimestre) =>
        Promise.resolve(
          sucesso(
            this.conteudo.npsRespostas === undefined
              ? this.conteudo.npsDoTrimestre === 'respondida'
              : this.conteudo.npsRespostas.includes(trimestre),
          ),
        ),
      lerCliente: (clienteId) =>
        Promise.resolve(sucesso(clienteId === this.conteudo.fazenda?.clienteId ? this.clienteDoNps() : null)),
    };
  }

  private clienteDoNps(): ClienteDoNps | null {
    if (this.conteudo.npsCliente !== undefined) return this.conteudo.npsCliente;
    const id = this.conteudo.fazenda?.id ?? 'fazenda-1';
    return {
      primeiraFazendaId: id,
      fazendas: [
        {
          id,
          criadoEm: paraInstante(Date.parse('2000-01-01T12:00:00.000Z')),
          fuso: this.conteudo.fazenda?.fuso ?? FUSO_UTC,
        },
      ],
      donosAtivos: 1,
    };
  }

  private lerAbertos(): ReadonlyArray<AlertaVigente> {
    return this.alertas
      .filter((alerta) => alerta.situacao !== 'fechado')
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
          (alerta) => alerta.situacao !== 'fechado' && chaveDoAlerta(alerta) === chaveDoAlerta(esperado),
        ),
    );
    for (const esperado of abertos) {
      this.alertas.push({
        id: `alerta-${String(this.proximoAlerta)}`,
        tipo: esperado.tipo,
        origemId: esperado.origemId,
        situacao: 'aberto',
        gravidade: esperado.gravidade,
      });
      this.proximoAlerta += 1;
    }
    if (abertos.length > 0) this.escritas.push(`abrir:${fazendaId}:${String(abertos.length)}`);
    return Promise.resolve(sucesso(abertos.length));
  }

  private fechar(ids: ReadonlyArray<string>): Promise<Resultado<number, FalhaDeConexao>> {
    let fechados = 0;
    for (const alerta of this.alertas) {
      if (alerta.situacao !== 'fechado' && ids.includes(alerta.id)) {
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
    get saude() {
      return motor.saudeEmMemoria.saude;
    },
    gravacoesDaSaude: motor.saudeEmMemoria.gravacoes,
    trocar: (mudanca: Partial<DadosDoMotorEmMemoria>) => {
      motor.trocar(mudanca);
    },
  };
}
