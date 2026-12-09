import type {
  CochoDaTelaDeCadastro,
  CurralDaTelaDeCadastro,
  PastoDaTelaDeCadastro,
  PluviometroDaTelaDeCadastro,
  RetiroDaTelaDeCadastro,
  SistemaDeTerminacaoDaTelaDeCadastro,
} from '@central/aplicacao';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import type { EnviarDaEstrutura } from './useGravacaoDaEstrutura.ts';

export type ContextoDaEstrutura = {
  readonly gestao: ReturnType<typeof useCasosDeUso>['gestao'];
  readonly fazendaId: string;
  readonly enviar: EnviarDaEstrutura;
};

export type PedidoDePasto = {
  readonly pasto: PastoDaTelaDeCadastro | null;
  readonly retiroId: string;
  readonly nome: string;
  readonly areaHa: number;
};

export type PedidoDeCurral = {
  readonly retiroId: string;
  readonly curral: CurralDaTelaDeCadastro | null;
  readonly nome: string;
  readonly sistemaDeTerminacaoId: string | null;
};

export type PedidoDeCocho = {
  readonly cocho: CochoDaTelaDeCadastro | null;
  readonly pastoId: string;
  readonly nome: string;
  readonly principal: boolean;
};

export type PedidoDePluviometro = {
  readonly retiroId: string;
  readonly pluviometro: PluviometroDaTelaDeCadastro | null;
  readonly nome: string;
};

export type PedidoDeRetiro = {
  readonly retiro: RetiroDaTelaDeCadastro | null;
  readonly nome: string;
  readonly capatazes: ReadonlyArray<string>;
};

function capatazesDe(contexto: ContextoDaEstrutura, id: string, capatazes: ReadonlyArray<string>) {
  const { gestao, fazendaId } = contexto;
  const definir = gestao.definirCapatazes;
  return definir === undefined
    ? undefined
    : definir({ chave: gestao.novoId(), id, comando: { fazendaId, usuarioIds: capatazes } });
}

export function salvarRetiro(contexto: ContextoDaEstrutura, pedido: PedidoDeRetiro) {
  const { gestao, fazendaId, enviar } = contexto;
  const gerir = gestao.gerirRetiro;
  if (gerir === undefined) return;
  const id = pedido.retiro?.id ?? gestao.novoId();
  enviar(async () => {
    const gravado = await gerir({
      chave: gestao.novoId(),
      id,
      comando:
        pedido.retiro === null
          ? { tipo: 'criar', fazendaId, nome: pedido.nome }
          : { tipo: 'editar', fazendaId, nome: pedido.nome },
    });
    if (!gravado.ok) return gravado;
    return capatazesDe(contexto, id, pedido.capatazes) ?? gravado;
  });
}

export function inativarRetiro(contexto: ContextoDaEstrutura, retiro: RetiroDaTelaDeCadastro) {
  const { gestao, fazendaId, enviar } = contexto;
  const gerir = gestao.gerirRetiro;
  if (gerir === undefined) return;
  enviar(() => gerir({ chave: gestao.novoId(), id: retiro.id, comando: { tipo: 'inativar', fazendaId } }));
}

export function salvarPasto(contexto: ContextoDaEstrutura, pedido: PedidoDePasto) {
  const { gestao, fazendaId, enviar } = contexto;
  const enviarPasto = gestao.enviarPasto;
  if (enviarPasto === undefined) return;
  const id = pedido.pasto?.id ?? gestao.novoId();
  enviar(() =>
    enviarPasto({
      chave: gestao.novoId(),
      id,
      comando: {
        fazendaId,
        retiroId: pedido.retiroId,
        nome: pedido.nome,
        areaHa: pedido.areaHa,
        pastoId: pedido.pasto?.id ?? null,
        modo: pedido.pasto === null ? 'cadastrar' : 'alterar',
      },
    }),
  );
}

export function inativarPasto(contexto: ContextoDaEstrutura, pasto: PastoDaTelaDeCadastro) {
  const { gestao, fazendaId, enviar } = contexto;
  const inativar = gestao.inativarPastos;
  if (inativar === undefined) return;
  enviar(() => inativar({ chave: gestao.novoId(), id: pasto.id, comando: { fazendaId, pastoIds: [pasto.id] } }));
}

export function salvarCurral(contexto: ContextoDaEstrutura, pedido: PedidoDeCurral) {
  const { gestao, fazendaId, enviar } = contexto;
  const gerir = gestao.gerirEstrutura;
  if (gerir === undefined) return;
  const id = pedido.curral?.id ?? gestao.novoId();
  enviar(() =>
    gerir({
      chave: gestao.novoId(),
      id,
      comando: {
        tipo: 'salvar_curral',
        fazendaId,
        retiroId: pedido.retiroId,
        sistemaDeTerminacaoId: pedido.sistemaDeTerminacaoId,
        nome: pedido.nome,
        modo: pedido.curral === null ? 'criar' : 'editar',
      },
    }),
  );
}

export function inativarCurral(contexto: ContextoDaEstrutura, curral: CurralDaTelaDeCadastro) {
  const { gestao, fazendaId, enviar } = contexto;
  const gerir = gestao.gerirEstrutura;
  if (gerir === undefined) return;
  enviar(() => gerir({ chave: gestao.novoId(), id: curral.id, comando: { tipo: 'inativar_curral', fazendaId } }));
}

export function salvarCocho(contexto: ContextoDaEstrutura, pedido: PedidoDeCocho) {
  const { gestao, fazendaId, enviar } = contexto;
  const gerir = gestao.gerirEstrutura;
  if (gerir === undefined) return;
  const id = pedido.cocho?.id ?? gestao.novoId();
  enviar(() =>
    gerir({
      chave: gestao.novoId(),
      id,
      comando: {
        tipo: 'salvar_cocho',
        fazendaId,
        pastoId: pedido.pastoId,
        nome: pedido.nome,
        principal: pedido.principal,
        modo: pedido.cocho === null ? 'criar' : 'editar',
      },
    }),
  );
}

export function inativarCocho(contexto: ContextoDaEstrutura, cocho: CochoDaTelaDeCadastro) {
  const { gestao, fazendaId, enviar } = contexto;
  const gerir = gestao.gerirEstrutura;
  if (gerir === undefined) return;
  enviar(() => gerir({ chave: gestao.novoId(), id: cocho.id, comando: { tipo: 'inativar_cocho', fazendaId } }));
}

export function salvarPluviometro(contexto: ContextoDaEstrutura, pedido: PedidoDePluviometro) {
  const { gestao, fazendaId, enviar } = contexto;
  const gerir = gestao.gerirEstrutura;
  if (gerir === undefined) return;
  const id = pedido.pluviometro?.id ?? gestao.novoId();
  enviar(() =>
    gerir({
      chave: gestao.novoId(),
      id,
      comando: {
        tipo: 'salvar_pluviometro',
        fazendaId,
        retiroId: pedido.retiroId,
        nome: pedido.nome,
        modo: pedido.pluviometro === null ? 'criar' : 'editar',
      },
    }),
  );
}

export function inativarPluviometro(contexto: ContextoDaEstrutura, pluviometro: PluviometroDaTelaDeCadastro) {
  const { gestao, fazendaId, enviar } = contexto;
  const gerir = gestao.gerirEstrutura;
  if (gerir === undefined) return;
  enviar(() =>
    gerir({
      chave: gestao.novoId(),
      id: pluviometro.id,
      comando: { tipo: 'inativar_pluviometro', fazendaId },
    }),
  );
}

export function salvarSistema(
  contexto: ContextoDaEstrutura,
  sistema: SistemaDeTerminacaoDaTelaDeCadastro | null,
  nome: string,
) {
  const { gestao, fazendaId, enviar } = contexto;
  const gerir = gestao.gerirEstrutura;
  if (gerir === undefined) return;
  const id = sistema?.id ?? gestao.novoId();
  enviar(() =>
    gerir({
      chave: gestao.novoId(),
      id,
      comando: {
        tipo: 'salvar_sistema_de_terminacao',
        fazendaId,
        nome,
        modo: sistema === null ? 'criar' : 'editar',
      },
    }),
  );
}

export function inativarSistema(contexto: ContextoDaEstrutura, sistema: SistemaDeTerminacaoDaTelaDeCadastro) {
  const { gestao, fazendaId, enviar } = contexto;
  const gerir = gestao.gerirEstrutura;
  if (gerir === undefined) return;
  enviar(() =>
    gerir({
      chave: gestao.novoId(),
      id: sistema.id,
      comando: { tipo: 'inativar_sistema_de_terminacao', fazendaId },
    }),
  );
}
