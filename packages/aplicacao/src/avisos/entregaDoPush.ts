import { destinoDoAvisoNoPush, type MensagemDePush } from '@central/dominio';
import type { EnvioDePush, ErroDeEnviarPush } from '../push/enviarPush.ts';
import {
  assuntoDe,
  canaisLigados,
  contas,
  marcarTodos,
  ZERO,
  type Contas,
  type DependenciasDoDistribuidor,
  type Grupo,
} from './gruposDeAvisos.ts';
import type { AvisoPendente } from './portas.ts';
import type { Resultado } from '@central/dominio';

export type ResultadoDoPush = {
  readonly contas: Contas;
  readonly reservaPorEmail: ReadonlySet<string>;
};

type Desfecho = {
  readonly dependencias: DependenciasDoDistribuidor;
  readonly candidatos: ReadonlyArray<AvisoPendente>;
  readonly envio: Resultado<EnvioDePush, ErroDeEnviarPush>;
};

const SEM_RESERVA: ReadonlySet<string> = new Set();

function querPush(aviso: AvisoPendente): boolean {
  return canaisLigados(aviso).includes('push');
}

function textoDoPush(avisos: ReadonlyArray<AvisoPendente>): string {
  const [unico] = avisos;
  if (avisos.length === 1 && unico !== undefined) return unico.texto;
  return avisos.map((aviso) => aviso.titulo).join('\n');
}

function mensagemDo(grupo: Grupo, candidatos: ReadonlyArray<AvisoPendente>, primeiro: AvisoPendente): MensagemDePush {
  return {
    titulo: assuntoDe(grupo.assunto, candidatos),
    texto: textoDoPush(candidatos),
    destino: destinoDoAvisoNoPush({
      tipo: primeiro.tipo,
      tipoDaPessoa: primeiro.tipoDaPessoa,
      fazendaId: primeiro.fazendaId,
    }),
    etiqueta: `aviso:${grupo.assunto}`,
  };
}

async function registrarDesfecho({ dependencias, candidatos, envio }: Desfecho): Promise<ResultadoDoPush> {
  const repositorio = dependencias.avisos;
  if (envio.ok && envio.valor.situacao === 'enviado') {
    await marcarTodos({ repositorio, avisos: candidatos, canal: 'push', situacao: 'entregue' });
    return { contas: contas({ pushes: 1 }), reservaPorEmail: SEM_RESERVA };
  }
  if (envio.ok || envio.erro.codigo === 'servico_desligado') {
    for (const aviso of candidatos) await repositorio.marcarPushSemInscricao(aviso.id);
    return {
      contas: contas({ descartados: candidatos.length }),
      reservaPorEmail: new Set(candidatos.map((aviso) => aviso.id)),
    };
  }
  const situacao = envio.erro.codigo === 'sem_cota' ? 'sem_cota' : 'falhou';
  await marcarTodos({ repositorio, avisos: candidatos, canal: 'push', situacao });
  return {
    contas: situacao === 'sem_cota' ? contas({ semCota: candidatos.length }) : contas({ falhas: candidatos.length }),
    reservaPorEmail: SEM_RESERVA,
  };
}

export async function entregarPush(dependencias: DependenciasDoDistribuidor, grupo: Grupo): Promise<ResultadoDoPush> {
  const semDecisao = grupo.avisos.filter((aviso) => !aviso.entregues.includes('push'));
  const candidatos = semDecisao.filter(querPush);
  await marcarTodos({
    repositorio: dependencias.avisos,
    avisos: semDecisao.filter((aviso) => !querPush(aviso)),
    canal: 'push',
    situacao: 'descartado',
  });
  const [primeiro] = candidatos;
  if (primeiro === undefined) return { contas: ZERO, reservaPorEmail: SEM_RESERVA };
  const envio = await dependencias.enviarPush({
    usuarioId: grupo.usuarioId,
    mensagem: mensagemDo(grupo, candidatos, primeiro),
  });
  return registrarDesfecho({ dependencias, candidatos, envio });
}
