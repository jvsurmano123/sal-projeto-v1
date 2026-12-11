import {
  decidirGestaoDaEquipeMaxima,
  falha,
  sucesso,
  type MembroDaEquipeMaxima,
  type Resultado,
} from '@central/dominio';
import type {
  CarteiraLiberada,
  FalhaDaGravacaoDaEquipeMaxima,
  PedidoGravadoDaEquipeMaxima,
  RepositorioDaEquipeMaxima,
  SessoesDoAuth,
} from '../equipe-maxima/portas.ts';

export type AtribuicaoEmMemoria = {
  readonly clienteId: string;
  readonly consultorId: string;
  readonly regiaoDoCliente: string | null;
};

export type EquipeMaximaEmMemoria = {
  readonly equipe: RepositorioDaEquipeMaxima;
  readonly sessoes: SessoesDoAuth;
  readonly membros: Map<string, MembroDaEquipeMaxima>;
  readonly sessoesCortadas: Set<string>;
  readonly gravados: PedidoGravadoDaEquipeMaxima[];
  readonly atribuicoes: AtribuicaoEmMemoria[];
};

function ehDiretoriaAtiva(membro: MembroDaEquipeMaxima): boolean {
  return membro.ativo && membro.lugares.some((lugar) => lugar.ativo && lugar.papel === 'diretoria');
}

function regiaoTemGestor(membros: Iterable<MembroDaEquipeMaxima>, regiaoId: string | null): boolean {
  return [...membros].some(
    (membro) => membro.ativo && membro.lugares.some((l) => l.ativo && l.papel === 'gestor' && l.regiaoId === regiaoId),
  );
}

function gravarEmMemoria(
  estado: EquipeMaximaEmMemoria,
  pedido: PedidoGravadoDaEquipeMaxima,
): Resultado<CarteiraLiberada, FalhaDaGravacaoDaEquipeMaxima> {
  const autor = estado.membros.get(pedido.autorId);
  if (autor === undefined) return falha({ codigo: 'fora_do_alcance_na_equipe_maxima' });
  const decidido = decidirGestaoDaEquipeMaxima(estado.membros.get(pedido.usuarioId) ?? null, pedido.comando, {
    autor,
    diretoriasAtivas: [...estado.membros.values()].filter(ehDiretoriaAtiva).length,
  });
  if (!decidido.ok) return falha({ codigo: 'registro_recusado' });
  estado.gravados.push(pedido);
  estado.membros.set(pedido.usuarioId, decidido.valor.membro);
  if (!decidido.valor.liberaACarteira) return sucesso({ clientes: 0, paraGestor: 0, paraDiretoria: 0 });
  const saem = estado.atribuicoes.filter((a) => a.consultorId === pedido.usuarioId);
  const ficam = estado.atribuicoes.filter((a) => a.consultorId !== pedido.usuarioId);
  estado.atribuicoes.splice(0, estado.atribuicoes.length, ...ficam);
  const clientes = new Map(saem.map((a) => [a.clienteId, a.regiaoDoCliente]));
  const paraGestor = [...clientes.values()].filter((r) => regiaoTemGestor(estado.membros.values(), r)).length;
  return sucesso({ clientes: clientes.size, paraGestor, paraDiretoria: clientes.size - paraGestor });
}

export function criarEquipeMaximaEmMemoria(
  membros: ReadonlyArray<MembroDaEquipeMaxima>,
  atribuicoes: ReadonlyArray<AtribuicaoEmMemoria> = [],
): EquipeMaximaEmMemoria {
  const estado: EquipeMaximaEmMemoria = {
    membros: new Map(membros.map((membro) => [membro.usuarioId, membro])),
    sessoesCortadas: new Set(),
    gravados: [],
    atribuicoes: [...atribuicoes],
    equipe: {
      lerMembro: (usuarioId) => Promise.resolve(sucesso(estado.membros.get(usuarioId) ?? null)),
      contarDiretoriasAtivas: () =>
        Promise.resolve(sucesso([...estado.membros.values()].filter(ehDiretoriaAtiva).length)),
      gravar: (pedido) => Promise.resolve(gravarEmMemoria(estado, pedido)),
    },
    sessoes: {
      cortar: (usuarioId) => {
        estado.sessoesCortadas.add(usuarioId);
        return Promise.resolve(sucesso(null));
      },
      devolver: (usuarioId) => {
        estado.sessoesCortadas.delete(usuarioId);
        return Promise.resolve(sucesso(null));
      },
    },
  };
  return estado;
}
