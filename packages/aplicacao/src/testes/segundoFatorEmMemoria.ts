import { falha, sucesso, type Instante } from '@central/dominio';
import type { Relogio } from '../compartilhado/portas.ts';
import type { ConfiancaNoAparelho, FalhaDeConexao, SegundoFator } from '../autorizacao/portas.ts';

export const CODIGO_DO_AUTENTICADOR_EM_MEMORIA = '123456';

export const CODIGOS_DE_RESERVA_EM_MEMORIA: ReadonlyArray<string> = [
  'K7M2P-9X4QR',
  'H3TZ8-WN5CA',
  'B6RJ2-MQ9VE',
  'F4XK7-PD3LS',
  'U8NC5-ZT2GY',
  'E9WH3-KR6JB',
  'S2VQ7-AX8MD',
  'N5LG4-CE9TP',
];

export type OpcoesDoSegundoFatorEmMemoria = {
  readonly relogio: Relogio;
  readonly autenticadorConfirmado?: boolean;
  readonly confirmadoEm?: Instante;
  readonly codigosDeReserva?: ReadonlyArray<string>;
  readonly falhaAoLer?: FalhaDeConexao;
};

export type SegundoFatorEmMemoria = SegundoFator & {
  readonly autenticadorConfirmado: () => boolean;
  readonly codigosDeReservaUsados: () => ReadonlyArray<string>;
};

type Estado = {
  readonly fatorPendente: string | undefined;
  readonly autenticadorConfirmado: boolean;
  readonly confirmadoEm: Instante | undefined;
  readonly codigosDeReserva: ReadonlyArray<string>;
  readonly usados: ReadonlyArray<string>;
  readonly fatoresCriados: number;
};

type Guarda = { readonly ler: () => Estado; readonly trocar: (mudanca: Partial<Estado>) => void };

function criarGuarda(inicial: Estado): Guarda {
  let estado = inicial;
  return {
    ler: () => estado,
    trocar: (mudanca) => {
      estado = { ...estado, ...mudanca };
    },
  };
}

const ID_DO_FATOR_CONFIRMADO = 'fator-confirmado';

function semHifen(codigo: string): string {
  return codigo.replace('-', '');
}

function criarLerEstado(guarda: Guarda, opcoes: OpcoesDoSegundoFatorEmMemoria): SegundoFator['lerEstado'] {
  return () => {
    const estado = guarda.ler();
    return Promise.resolve(
      opcoes.falhaAoLer === undefined
        ? sucesso({
            fatorConfirmadoId: estado.autenticadorConfirmado ? ID_DO_FATOR_CONFIRMADO : undefined,
            confirmadoEm: estado.confirmadoEm,
          })
        : falha(opcoes.falhaAoLer),
    );
  };
}

function criarIniciarConfiguracao(guarda: Guarda): SegundoFator['iniciarConfiguracao'] {
  return () => {
    const fatoresCriados = guarda.ler().fatoresCriados + 1;
    const fatorPendente = `fator-novo-${String(fatoresCriados)}`;
    guarda.trocar({ fatoresCriados, fatorPendente });
    return Promise.resolve(
      sucesso({
        fatorId: fatorPendente,
        qrCode: 'data:image/svg+xml;utf-8,<svg/>',
        segredo: 'JBSWY3DPEHPK3PXP',
      }),
    );
  };
}

function criarConfirmarCodigo(guarda: Guarda, relogio: Relogio): SegundoFator['confirmarCodigo'] {
  return (fatorId, codigo) => {
    const estado = guarda.ler();
    const fatorConhecido =
      fatorId === estado.fatorPendente || (fatorId === ID_DO_FATOR_CONFIRMADO && estado.autenticadorConfirmado);
    if (!fatorConhecido) return Promise.resolve(falha({ codigo: 'falha_no_servidor' }));
    if (codigo !== CODIGO_DO_AUTENTICADOR_EM_MEMORIA) return Promise.resolve(falha({ codigo: 'codigo_errado' }));
    guarda.trocar({ fatorPendente: undefined, autenticadorConfirmado: true, confirmadoEm: relogio.agora() });
    return Promise.resolve(sucesso(null));
  };
}

function criarGerarCodigosDeReserva(guarda: Guarda): SegundoFator['gerarCodigosDeReserva'] {
  return () => {
    if (guarda.ler().confirmadoEm === undefined) return Promise.resolve(falha({ codigo: 'falha_no_servidor' }));
    guarda.trocar({ codigosDeReserva: CODIGOS_DE_RESERVA_EM_MEMORIA.map(semHifen), usados: [] });
    return Promise.resolve(sucesso(CODIGOS_DE_RESERVA_EM_MEMORIA));
  };
}

function criarUsarCodigoDeReserva(guarda: Guarda): SegundoFator['usarCodigoDeReserva'] {
  return (codigo) => {
    const estado = guarda.ler();
    if (!estado.codigosDeReserva.includes(codigo) || estado.usados.includes(codigo)) {
      return Promise.resolve(falha({ codigo: 'codigo_errado' }));
    }
    guarda.trocar({ usados: [...estado.usados, codigo], autenticadorConfirmado: false });
    return Promise.resolve(sucesso(null));
  };
}

export function criarSegundoFatorEmMemoria(opcoes: OpcoesDoSegundoFatorEmMemoria): SegundoFatorEmMemoria {
  const guarda = criarGuarda({
    fatorPendente: undefined,
    autenticadorConfirmado: opcoes.autenticadorConfirmado ?? false,
    confirmadoEm: opcoes.confirmadoEm,
    codigosDeReserva: (opcoes.codigosDeReserva ?? []).map(semHifen),
    usados: [],
    fatoresCriados: 0,
  });
  return {
    lerEstado: criarLerEstado(guarda, opcoes),
    iniciarConfiguracao: criarIniciarConfiguracao(guarda),
    confirmarCodigo: criarConfirmarCodigo(guarda, opcoes.relogio),
    gerarCodigosDeReserva: criarGerarCodigosDeReserva(guarda),
    usarCodigoDeReserva: criarUsarCodigoDeReserva(guarda),
    autenticadorConfirmado: () => guarda.ler().autenticadorConfirmado,
    codigosDeReservaUsados: () => guarda.ler().usados,
  };
}

export type ConfiancaEmMemoria = ConfiancaNoAparelho & {
  readonly confiancas: () => Readonly<Record<string, Instante>>;
};

export function criarConfiancaEmMemoria(inicial: Readonly<Record<string, Instante>> = {}): ConfiancaEmMemoria {
  let confiancas: Readonly<Record<string, Instante>> = inicial;
  return {
    lerConfiarAte: (usuarioId) => confiancas[usuarioId],
    confiarAte: (usuarioId, ate) => {
      confiancas = { ...confiancas, [usuarioId]: ate };
    },
    confiancas: () => confiancas,
  };
}

export function criarRelogioFixo(agora: Instante): Relogio {
  return { agora: () => agora };
}
