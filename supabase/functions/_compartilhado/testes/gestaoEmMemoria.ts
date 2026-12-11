import type { RepositorioDaGestao } from '@central/aplicacao';
import { criarRelogioEmMemoria } from '@central/aplicacao/testes/emMemoria.ts';
import { falha, sucesso, type CarteiraDoCliente } from '@central/dominio';
import { instanteDeTeste } from '@central/dominio/testes';
import { ligarGestao } from '../gestao.ts';
import { AGORA, type PerfilDeTeste } from './padroesEmMemoria.ts';

type Registro = { readonly id: string; readonly versao: number };

export function criarRepositorioEmMemoria<T extends Registro>(iniciais: ReadonlyArray<T> = []): RepositorioDaGestao<T> {
  const guardados = new Map(iniciais.map((registro) => [registro.id, registro]));
  const comandos = new Map<string, string>();
  return {
    ler: (id) => Promise.resolve(sucesso(guardados.get(id) ?? null)),
    jaGravou: (chave) => Promise.resolve(sucesso(comandos.has(chave) ? 'ja_gravou' : 'nova')),
    guardar: ({ chave, comando, registro }) => {
      const conteudo = JSON.stringify(comando);
      const anterior = comandos.get(chave);
      if (anterior !== undefined) {
        return Promise.resolve(anterior === conteudo ? sucesso(null) : falha({ codigo: 'chave_reutilizada' }));
      }
      comandos.set(chave, conteudo);
      guardados.set(registro.id, registro);
      return Promise.resolve(sucesso(null));
    },
  };
}

export function montarGestaoEmMemoria(perfilInicial: PerfilDeTeste, carteiras: ReadonlyArray<CarteiraDoCliente> = []) {
  let perfil = perfilInicial;
  const repositorios: Omit<Parameters<typeof ligarGestao>[0], 'lerUsuarioParaAutorizar' | 'relogio'> = {
    acoes: criarRepositorioEmMemoria(),
    alertas: criarRepositorioEmMemoria(),
    visitas: criarRepositorioEmMemoria(),
    pedidos: criarRepositorioEmMemoria(),
    equipe: criarRepositorioEmMemoria(),
    contratos: criarRepositorioEmMemoria(),
    satisfacao: criarRepositorioEmMemoria(),
    carteiras: criarRepositorioEmMemoria(carteiras),
    comentarios: criarRepositorioEmMemoria(),
  };
  const servidor = ligarGestao({
    ...repositorios,
    lerUsuarioParaAutorizar: (id) => Promise.resolve({ id, ...perfil }),
    relogio: criarRelogioEmMemoria(instanteDeTeste(AGORA)),
  });
  const trocarPerfil = (novo: PerfilDeTeste) => {
    perfil = novo;
  };
  return { servidor, repositorios, trocarPerfil };
}
