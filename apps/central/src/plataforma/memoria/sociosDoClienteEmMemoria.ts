import { falha, sucesso } from '@central/dominio';
import type {
  LigacaoDosSocios,
  PessoaQuePodeSerSocia,
  SocioDoCadastro,
} from '../../funcionalidades/cliente-cadastro/portas.ts';

export type SociosEmMemoria = {
  readonly socios?: ReadonlyArray<SocioDoCadastro>;
  readonly pessoas?: ReadonlyArray<PessoaQuePodeSerSocia>;
};

export function criarSociosDoClienteEmMemoria(iniciais: SociosEmMemoria = {}): LigacaoDosSocios {
  let socios = iniciais.socios ?? [];
  const pessoas = iniciais.pessoas ?? [];
  return {
    ler: () => Promise.resolve(sucesso({ socios, pessoas })),
    ligar: ({ socioId, usuarioId }) => {
      const pessoa = usuarioId === null ? null : pessoas.find((candidata) => candidata.usuarioId === usuarioId);
      if (pessoa === undefined) return Promise.resolve(falha({ codigo: 'pessoa_fora_do_cliente' }));
      const jaLigada = socios.some((socio) => socio.socioId !== socioId && socio.usuarioId === usuarioId);
      if (usuarioId !== null && jaLigada) return Promise.resolve(falha({ codigo: 'pessoa_ja_ligada' }));
      socios = socios.map((socio) =>
        socio.socioId === socioId ? { ...socio, usuarioId, pessoa: pessoa?.nome ?? null } : socio,
      );
      return Promise.resolve(sucesso(null));
    },
  };
}
