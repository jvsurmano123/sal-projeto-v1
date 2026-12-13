import type { DadosTecnicosDoChamado, Resultado } from '@central/dominio';

export type FalhaDosChamados = { readonly codigo: string };

export type EntradaDaAbertura = {
  readonly usuarioId: string;
  readonly chave: string;
  readonly chamadoId: string;
  readonly rota: string;
  readonly descricao: string;
  readonly dadosTecnicos: DadosTecnicosDoChamado;
};

export type EntradaDaResposta = {
  readonly usuarioId: string;
  readonly chave: string;
  readonly chamadoId: string;
  readonly resposta: string;
};

export type EntradaDaCaptura = { readonly usuarioId: string; readonly chamadoId: string };

export type ChamadosDoServidor = {
  readonly lerCaptura: (
    entrada: EntradaDaCaptura,
  ) => Promise<Resultado<{ readonly url: string | null }, FalhaDosChamados>>;
  readonly abrir: (entrada: EntradaDaAbertura) => Promise<Resultado<{ readonly id: string }, FalhaDosChamados>>;
  readonly responder: (entrada: EntradaDaResposta) => Promise<Resultado<{ readonly id: string }, FalhaDosChamados>>;
};
