import { falha, sucesso, type SituacaoDoTermo, type TermoDeUso } from '@central/dominio';
import { mascararEmail } from '../acesso/casos-de-uso/convites.ts';
import type {
  AdaptadoresDoAcesso,
  CanalDosConvites,
  CofreDeTokens,
  ContasDeAcesso,
  ConviteDaLista,
  DetalhesDoConvite,
  RepositorioDeConvites,
} from '../acesso/portas.ts';

export const TERMO_EM_MEMORIA: TermoDeUso = {
  versao: 3,
  publicadoEm: '2026-11-01',
  resumo: 'Os dados da fazenda são seus. A Máxima usa números sem o nome da fazenda para comparar regiões.',
  paragrafos: [
    'Ao aceitar, você também aceita o uso dos dados da fazenda sem o nome (anonimizados) nos comparativos da Máxima.',
    'Fica registrado quem aceitou, a versão do termo, a data e a hora.',
  ],
};

export const resumoEmMemoria = (token: string) => `resumo:${token}`;

export function criarCofreEmMemoria(tokens: ReadonlyArray<string> = ['token-1', 'token-2', 'token-3']): CofreDeTokens {
  let proximo = 0;
  return {
    sortear: () => {
      const token = tokens[proximo % tokens.length] ?? 'token';
      proximo += 1;
      return Promise.resolve({ token, resumo: resumoEmMemoria(token) });
    },
    resumir: (token) => Promise.resolve(resumoEmMemoria(token)),
  };
}

export function criarContasEmMemoria(existentes: ReadonlyArray<string> = []) {
  const emails = new Map<string, string>(existentes.map((email) => [email, `conta-${email}`]));
  const contas: ContasDeAcesso & { readonly emails: Map<string, string> } = {
    emails,
    criarConta: (email) => {
      if (emails.has(email)) return Promise.resolve(falha({ codigo: 'conta_existente' }));
      const id = `conta-${email}`;
      emails.set(email, id);
      return Promise.resolve(sucesso(id));
    },
    desfazerConta: (usuarioId) => {
      for (const [email, id] of emails) if (id === usuarioId) emails.delete(email);
      return Promise.resolve();
    },
  };
  return contas;
}

export function criarRepositorioDeConvitesEmMemoria(iniciais: ReadonlyArray<[string, DetalhesDoConvite]> = []) {
  const porResumo = new Map(iniciais);
  const aceites: Array<{ readonly conviteId: string; readonly usuarioId: string; readonly nome: string }> = [];
  const acharPeloId = (id: string) => [...porResumo.values()].find((convite) => convite.id === id) ?? null;
  const trocar = (id: string, novo: (atual: DetalhesDoConvite) => DetalhesDoConvite) => {
    for (const [resumo, convite] of porResumo) if (convite.id === id) porResumo.set(resumo, novo(convite));
  };
  const repositorio: RepositorioDeConvites & { readonly porResumo: typeof porResumo; readonly aceites: typeof aceites } = {
    porResumo,
    aceites,
    lerPeloResumo: (resumo) => Promise.resolve(sucesso(porResumo.get(resumo) ?? null)),
    lerPeloId: (id) => Promise.resolve(sucesso(acharPeloId(id))),
    criar: (autorId, convite, resumo) => {
      porResumo.set(resumo, { ...convite, quemConvidou: autorId, lugar: 'Fazenda', nomesDosRetiros: [] });
      return Promise.resolve(sucesso(null));
    },
    revogar: (_autorId, id, versaoEsperada) => {
      const atual = acharPeloId(id);
      if (atual?.versao !== versaoEsperada) return Promise.resolve(falha({ codigo: 'registro_desatualizado' }));
      trocar(id, (convite) => ({ ...convite, versao: convite.versao + 1, situacao: 'revogado' }));
      return Promise.resolve(sucesso(null));
    },
    aceitar: (conviteId, usuarioId, nome) => {
      aceites.push({ conviteId, usuarioId, nome });
      trocar(conviteId, (convite) => ({ ...convite, versao: convite.versao + 1, situacao: 'aceito' }));
      return Promise.resolve(sucesso(null));
    },
  };
  return repositorio;
}

export type OpcoesDoAcessoEmMemoria = {
  readonly convites?: ReadonlyArray<[string, DetalhesDoConvite]>;
  readonly termo?: TermoDeUso | null;
  readonly termoAceito?: boolean;
};

function situacaoDoTermo(termo: TermoDeUso | null, aceito: boolean): SituacaoDoTermo {
  if (termo === null) return { tipo: 'sem_termo' };
  return aceito ? { tipo: 'aceito', versao: termo.versao, aceitoEm: '2026-12-01T12:00:00.000Z' } : { tipo: 'pendente', termo };
}

function paraLista(convite: DetalhesDoConvite): ConviteDaLista {
  const { id, versao, nome, email, alvo, expiraEm, situacao } = convite;
  return { id, versao, nome, email, alvo, expiraEm, situacao };
}

function criarCanalDosConvitesEmMemoria(convites: Map<string, DetalhesDoConvite>): CanalDosConvites {
  return {
  abrir: (token) => {
    const convite = convites.get(token);
    if (convite?.situacao !== 'pendente') return Promise.resolve(falha({ codigo: 'convite_invalido' }));
    const { quemConvidou, lugar, alvo, nomesDosRetiros, expiraEm } = convite;
    return Promise.resolve(
      sucesso({ quemConvidou, lugar, alvo, nomesDosRetiros, expiraEm, emailMascarado: mascararEmail(convite.email) }),
    );
  },
  aceitar: ({ token, senha }) => {
    const convite = convites.get(token);
    if (convite?.situacao !== 'pendente') return Promise.resolve(falha({ codigo: 'convite_invalido' }));
    if (senha.length < 8) return Promise.resolve(falha({ codigo: 'senha_curta' }));
    convites.set(token, { ...convite, situacao: 'aceito' });
    return Promise.resolve(sucesso({ email: convite.email }));
  },
  criar: (pedido) => {
    const token = `token-${pedido.id}`;
    const expiraEm = '2026-12-09T15:00:00.000Z';
    convites.set(token, {
      ...pedido,
      versao: 1,
      criadoPor: 'eu',
      expiraEm,
      situacao: 'pendente',
      quemConvidou: 'Você',
      lugar: 'Fazenda',
      nomesDosRetiros: [],
    });
    return Promise.resolve(sucesso({ id: pedido.id, token, expiraEm }));
  },
  revogar: ({ id }) => {
    for (const [token, convite] of convites) {
      if (convite.id === id) convites.set(token, { ...convite, situacao: 'revogado', versao: convite.versao + 1 });
    }
    return Promise.resolve(sucesso(null));
  },
  listarDaFazenda: (fazendaId) =>
    Promise.resolve(
      sucesso(
        [...convites.values()]
          .filter(({ alvo }) => alvo.tipo === 'fazenda' && alvo.fazendaId === fazendaId)
          .map(paraLista),
      ),
    ),
};
}

export function criarAcessoEmMemoria(opcoes: OpcoesDoAcessoEmMemoria = {}) {
  const convites = new Map(opcoes.convites ?? []);
  const termo = opcoes.termo === undefined ? TERMO_EM_MEMORIA : opcoes.termo;
  const linksPedidos: string[] = [];
  const estado = { termoAceito: opcoes.termoAceito ?? true, senhaTrocada: '', linksPedidos };
  const adaptadores: AdaptadoresDoAcesso = {
    convites: criarCanalDosConvitesEmMemoria(convites),
    termo: {
      lerSituacao: () => Promise.resolve(sucesso(situacaoDoTermo(termo, estado.termoAceito))),
      aceitar: () => {
        estado.termoAceito = true;
        return Promise.resolve(sucesso(null));
      },
    },
    conta: {
      pedirLinkDeNovaSenha: (email) => {
        estado.linksPedidos.push(email);
        return Promise.resolve(sucesso(null));
      },
      trocarSenha: (senha) => {
        estado.senhaTrocada = senha;
        return Promise.resolve(sucesso(null));
      },
      sairDosOutrosAparelhos: () => Promise.resolve(sucesso(null)),
    },
  };
  return { adaptadores, convites, estado };
}
