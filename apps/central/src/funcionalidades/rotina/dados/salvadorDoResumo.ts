import type { FalhaDoPedidoDeGestao } from '@central/aplicacao';
import type { EnviarNoRelatorio } from './envioDoRelatorio.ts';
import { resumoPassouDoLimite } from './limiteDoResumo.ts';
import { criarObservavel, type Observavel } from './observavel.ts';
import type { GuardaDoRascunho, Rascunho } from './rascunhoDoResumo.ts';

export const ESPERA_PARA_SALVAR = 1200;
const VOLTAS = 5;

export type EnvioDoResumo =
  | { readonly tipo: 'parado' }
  | { readonly tipo: 'salvando' }
  | { readonly tipo: 'falhou'; readonly falha: FalhaDoPedidoDeGestao }
  | { readonly tipo: 'mudou'; readonly outro: string };

export type EstadoDoResumo = { readonly rascunho: Rascunho | null; readonly envio: EnvioDoResumo };

export type ResumoNoServidor = { readonly guardado: string | null };

export type SalvadorDoResumo = Observavel<EstadoDoResumo> & {
  readonly escrever: (texto: string, guardado: string | null) => void;
  readonly salvarAgora: () => Promise<'salvo' | 'pendente'>;
  readonly ficarCom: (texto: string) => Promise<'salvo' | 'pendente'>;
  readonly parar: () => void;
};

type Dependencias = {
  readonly enviar: EnviarNoRelatorio;
  readonly reler: () => Promise<ResumoNoServidor | null>;
  readonly guarda: GuardaDoRascunho;
};

function jaSalvo(rascunho: Rascunho | null): boolean {
  return rascunho === null || rascunho.texto === rascunho.lido;
}

function resumoMudou(falha: FalhaDoPedidoDeGestao): boolean {
  return falha.codigo === 'recusado' && falha.motivo === 'resumo_mudou';
}

function criarGravacao({ enviar, reler, guarda }: Dependencias) {
  const estado = criarObservavel<EstadoDoResumo>({ rascunho: guarda.ler(), envio: { tipo: 'parado' } });
  const mudar = (mudanca: Partial<EstadoDoResumo>) => {
    estado.mudar({ ...estado.ler(), ...mudanca });
    const { rascunho } = estado.ler();
    guarda.guardar(jaSalvo(rascunho) ? null : rascunho);
  };
  const aceitarLido = (lido: string | null) => {
    const { rascunho } = estado.ler();
    if (rascunho !== null) mudar({ rascunho: { ...rascunho, lido } });
  };
  const conferirOutroTexto = async (falha: FalhaDoPedidoDeGestao): Promise<'de_novo' | 'pendente'> => {
    const relido = await reler();
    if (relido === null) {
      mudar({ envio: { tipo: 'falhou', falha } });
      return 'pendente';
    }
    const { guardado } = relido;
    if (guardado === null || guardado === estado.ler().rascunho?.texto) {
      aceitarLido(guardado);
      return 'de_novo';
    }
    mudar({ envio: { tipo: 'mudou', outro: guardado } });
    return 'pendente';
  };
  const gravarUmaVez = async (rascunho: Rascunho): Promise<'de_novo' | 'pendente'> => {
    if (resumoPassouDoLimite(rascunho.texto)) {
      mudar({ envio: { tipo: 'parado' } });
      return 'pendente';
    }
    mudar({ envio: { tipo: 'salvando' } });
    const enviado = await enviar({ tipo: 'salvar_resumo', resumo: rascunho.texto, lido: rascunho.lido });
    if (!enviado.ok && resumoMudou(enviado.erro)) return conferirOutroTexto(enviado.erro);
    if (!enviado.ok) {
      mudar({ envio: { tipo: 'falhou', falha: enviado.erro } });
      return 'pendente';
    }
    aceitarLido(rascunho.texto);
    if (jaSalvo(estado.ler().rascunho) && (await reler()) !== null && jaSalvo(estado.ler().rascunho)) {
      mudar({ rascunho: null });
    }
    return 'de_novo';
  };
  const gravar = async (): Promise<'salvo' | 'pendente'> => {
    for (let volta = 0; volta < VOLTAS; volta += 1) {
      const { rascunho, envio } = estado.ler();
      if (envio.tipo === 'mudou') return 'pendente';
      if (rascunho === null || jaSalvo(rascunho)) {
        mudar({ envio: { tipo: 'parado' } });
        return 'salvo';
      }
      if ((await gravarUmaVez(rascunho)) === 'pendente') return 'pendente';
    }
    mudar({ envio: { tipo: 'falhou', falha: { codigo: 'registro_desatualizado' } } });
    return 'pendente';
  };
  return { estado, mudar, gravar };
}

export function criarSalvadorDoResumo(dependencias: Dependencias): SalvadorDoResumo {
  const { estado, mudar, gravar } = criarGravacao(dependencias);
  const espera: { relogio?: ReturnType<typeof setTimeout>; emCurso: Promise<'salvo' | 'pendente'> | null } = {
    emCurso: null,
  };
  const parar = () => {
    clearTimeout(espera.relogio);
  };
  const salvarAgora = () => {
    parar();
    espera.emCurso ??= gravar().finally(() => {
      espera.emCurso = null;
    });
    return espera.emCurso;
  };
  const salvarDepois = () => {
    parar();
    espera.relogio = setTimeout(() => void salvarAgora(), ESPERA_PARA_SALVAR);
  };
  return {
    ler: estado.ler,
    observar: estado.observar,
    escrever: (texto, guardado) => {
      const { rascunho, envio } = estado.ler();
      mudar({ rascunho: { texto, lido: rascunho === null ? guardado : rascunho.lido } });
      if (envio.tipo !== 'mudou') salvarDepois();
    },
    salvarAgora,
    ficarCom: (texto) => {
      const { envio } = estado.ler();
      if (envio.tipo === 'mudou') mudar({ rascunho: { texto, lido: envio.outro }, envio: { tipo: 'parado' } });
      return salvarAgora();
    },
    parar,
  };
}
