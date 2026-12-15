import type { SituacaoDaEntrega } from './portas.ts';
import {
  assuntoDe,
  canaisLigados,
  contas,
  emailUtilizavel,
  marcarTodos,
  textoDos,
  type Contas,
  type DependenciasDoDistribuidor,
  type Grupo,
} from './gruposDeAvisos.ts';
import type { AvisoPendente } from './portas.ts';

export type PedidoDeEntregaDoEmail = {
  readonly dependencias: DependenciasDoDistribuidor;
  readonly grupo: Grupo;
  readonly email: 'ligado' | 'desligado';
  readonly reserva: ReadonlySet<string>;
};

function podeReceberEmail(aviso: AvisoPendente, reserva: ReadonlySet<string>): boolean {
  return (
    !aviso.entregues.includes('email') &&
    emailUtilizavel(aviso) &&
    (canaisLigados(aviso).includes('email') || aviso.reservaPorEmail || reserva.has(aviso.id))
  );
}

function semDecisao(avisos: ReadonlyArray<AvisoPendente>): ReadonlyArray<AvisoPendente> {
  return avisos.filter((aviso) => !aviso.entregues.includes('email'));
}

function contasDa(situacao: SituacaoDaEntrega, quantidade: number): Contas {
  if (situacao === 'entregue') return contas({ emails: 1 });
  if (situacao === 'sem_cota') return contas({ semCota: quantidade });
  if (situacao === 'descartado') return contas({ descartados: quantidade });
  return contas({ falhas: quantidade });
}

export async function entregarEmail({ dependencias, grupo, email, reserva }: PedidoDeEntregaDoEmail): Promise<Contas> {
  const repositorio = dependencias.avisos;
  const candidatos = grupo.avisos.filter((aviso) => podeReceberEmail(aviso, reserva));
  if (email === 'desligado' || candidatos.length === 0 || grupo.email === null) {
    const dispensados = semDecisao(grupo.avisos);
    await marcarTodos({ repositorio, avisos: dispensados, canal: 'email', situacao: 'descartado' });
    return contas({ descartados: dispensados.length });
  }
  const envio = await dependencias.enviarEmail({
    para: grupo.email,
    assunto: assuntoDe(grupo.assunto, candidatos),
    texto: textoDos(candidatos),
    tipo: 'aviso',
  });
  const dispensados = semDecisao(grupo.avisos).filter((aviso) => !candidatos.includes(aviso));
  await marcarTodos({ repositorio, avisos: dispensados, canal: 'email', situacao: 'descartado' });
  let situacao: SituacaoDaEntrega = 'entregue';
  if (!envio.ok) situacao = envio.erro.codigo === 'sem_cota' ? 'sem_cota' : 'falhou';
  else if (envio.valor.situacao === 'descartado') situacao = 'descartado';
  await marcarTodos({ repositorio, avisos: candidatos, canal: 'email', situacao });
  return contasDa(situacao, candidatos.length);
}
