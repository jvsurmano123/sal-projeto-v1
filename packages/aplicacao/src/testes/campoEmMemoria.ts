import {
  ErroInterno,
  falha,
  paraIdDeEvento,
  sucesso,
  type EventoNoLivro,
  type IdDeEvento,
  type LivroDeEventos,
} from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type { GeradorDeIdDeEvento, RegistradorDeEventos, RepositorioDeEventos } from '../campo/portas.ts';

const DIGITOS_DO_FINAL_DO_UUID = 12;

export type RepositorioDeEventosEmMemoria<F> = RepositorioDeEventos<F> & {
  readonly cortarConexao: () => void;
  readonly voltarConexao: () => void;
};

export function criarRepositorioDeEventosEmMemoria<F>(): RepositorioDeEventosEmMemoria<F> {
  const livros = new Map<string, LivroDeEventos<F>>();
  let conectado = true;
  const semConexao = falha<FalhaDeConexao>({ codigo: 'sem_conexao' });

  return {
    lerLivro: (fazendaId) => Promise.resolve(conectado ? sucesso(livros.get(fazendaId) ?? []) : semConexao),
    gravar: (fazendaId, evento: EventoNoLivro<F>) => {
      if (!conectado) {
        return Promise.resolve(semConexao);
      }
      const livro = livros.get(fazendaId) ?? [];
      if (!livro.some((gravado) => gravado.cabecalho.id === evento.cabecalho.id)) {
        livros.set(fazendaId, [...livro, evento]);
      }
      return Promise.resolve(sucesso(null));
    },
    cortarConexao: () => {
      conectado = false;
    },
    voltarConexao: () => {
      conectado = true;
    },
  };
}

export function criarGeradorDeIdDeEventoEmMemoria(): GeradorDeIdDeEvento {
  let ultimo = 0;
  return {
    gerar: (): IdDeEvento => {
      ultimo += 1;
      const texto = `00000000-0000-7000-8000-${String(ultimo).padStart(DIGITOS_DO_FINAL_DO_UUID, '0')}`;
      const id = paraIdDeEvento(texto);
      if (!id.ok) {
        throw new ErroInterno(`id de evento inválido: ${texto}`);
      }
      return id.valor;
    },
  };
}

export type RegistradorDeEventosEmMemoria<E> = RegistradorDeEventos<E> & { readonly registrados: ReadonlyArray<E> };

export function criarRegistradorDeEventosEmMemoria<E>(): RegistradorDeEventosEmMemoria<E> {
  const registrados: E[] = [];
  return {
    registrados,
    registrar: (evento) => {
      registrados.push(evento);
      return Promise.resolve(sucesso(null));
    },
  };
}

export function criarGeradorDeIdFixo(id: IdDeEvento): GeradorDeIdDeEvento {
  return { gerar: () => id };
}
