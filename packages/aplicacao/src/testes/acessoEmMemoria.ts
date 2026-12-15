import {
  conferirPerfilERetiros,
  falha,
  PREFERENCIAS_SEM_ESCOLHA,
  sucesso,
  sugerirNomeDeUsuario,
  TAMANHO_MINIMO_DA_SENHA,
  validarNomeDeUsuario,
  type PreferenciasDoUsuario,
  type SituacaoDoConvite,
  type SituacaoDoEmail,
  type SituacaoDoTermo,
  type TermoDeUso,
} from '@central/dominio';
import { mascararEmail } from '../acesso/casos-de-uso/convites.ts';
import type {
  AdaptadoresDoAcesso,
  CanalDasPessoasSemEmail,
  CanalDosConvites,
  CofreDeTokens,
  ContasDeAcesso,
  ConviteDaLista,
  DetalhesDoConvite,
  PedidoDaPessoaSemEmailNaFazenda,
  PreferenciasDaConta,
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
    entrar: (email, senha) => {
      const id = emails.get(email);
      if (id === undefined) return Promise.resolve(falha({ codigo: 'senha_invalida' }));
      return Promise.resolve(senha === '' ? falha({ codigo: 'senha_invalida' }) : sucesso(id));
    },
    desfazerConta: (usuarioId) => {
      for (const [email, id] of emails) if (id === usuarioId) emails.delete(email);
      return Promise.resolve();
    },
  };
  return contas;
}

type ConvitesPorChave = Map<string, DetalhesDoConvite>;
type Aceite = { readonly conviteId: string; readonly usuarioId: string; readonly nome: string };

function acharPeloId(convites: ConvitesPorChave, id: string) {
  return [...convites.values()].find((convite) => convite.id === id) ?? null;
}

function trocar(convites: ConvitesPorChave, id: string, situacao: SituacaoDoConvite) {
  for (const [chave, convite] of convites) {
    if (convite.id === id) convites.set(chave, { ...convite, versao: convite.versao + 1, situacao });
  }
}

function gravacoesEmMemoria(
  porResumo: ConvitesPorChave,
  aceites: Aceite[],
): Pick<RepositorioDeConvites, 'criar' | 'revogar' | 'aceitar'> {
  return {
    criar: (autorId, convite, resumo) => {
      porResumo.set(resumo, { ...convite, quemConvidou: autorId, lugar: 'Fazenda', nomesDosRetiros: [] });
      return Promise.resolve(sucesso(null));
    },
    revogar: (_autorId, id, versaoEsperada) => {
      if (acharPeloId(porResumo, id)?.versao !== versaoEsperada) {
        return Promise.resolve(falha({ codigo: 'registro_desatualizado' }));
      }
      trocar(porResumo, id, 'revogado');
      return Promise.resolve(sucesso(null));
    },
    aceitar: (conviteId, usuarioId, nome) => {
      aceites.push({ conviteId, usuarioId, nome });
      trocar(porResumo, conviteId, 'aceito');
      return Promise.resolve(sucesso(null));
    },
  };
}

export function criarRepositorioDeConvitesEmMemoria(
  iniciais: ReadonlyArray<[string, DetalhesDoConvite]> = [],
  situacoesDosEmails: Readonly<Record<string, SituacaoDoEmail>> = {},
) {
  const porResumo: ConvitesPorChave = new Map(iniciais);
  const aceites: Aceite[] = [];
  const repositorio: RepositorioDeConvites & {
    readonly porResumo: ConvitesPorChave;
    readonly aceites: ReadonlyArray<Aceite>;
  } = {
    porResumo,
    aceites,
    lerPeloResumo: (resumo) => Promise.resolve(sucesso(porResumo.get(resumo) ?? null)),
    lerPeloId: (id) => Promise.resolve(sucesso(acharPeloId(porResumo, id))),
    lerSituacaoDoEmail: (email) => Promise.resolve(sucesso(situacoesDosEmails[email] ?? 'livre')),
    ...gravacoesEmMemoria(porResumo, aceites),
  };
  return repositorio;
}

export type OpcoesDoAcessoEmMemoria = {
  readonly convites?: ReadonlyArray<[string, DetalhesDoConvite]>;
  readonly termo?: SituacaoDoTermo['tipo'];
  readonly leituraDosServicos?: 'confirma' | 'falha';
};

function situacaoDoTermo(tipo: SituacaoDoTermo['tipo']): SituacaoDoTermo {
  if (tipo === 'sem_termo') return { tipo };
  if (tipo === 'pendente') return { tipo, termo: TERMO_EM_MEMORIA };
  return { tipo, versao: TERMO_EM_MEMORIA.versao, aceitoEm: '2026-12-01T12:00:00.000Z' };
}

function paraLista(convite: DetalhesDoConvite): ConviteDaLista {
  const { id, versao, nome, email, alvo, expiraEm, situacao } = convite;
  return { id, versao, nome, email, alvo, expiraEm, situacao };
}

function abrirEmMemoria(convites: ConvitesPorChave): CanalDosConvites['abrir'] {
  return (token) => {
    const convite = convites.get(token);
    if (convite?.situacao !== 'pendente') return Promise.resolve(falha({ codigo: 'convite_invalido' }));
    const { quemConvidou, lugar, alvo, nomesDosRetiros, expiraEm } = convite;
    return Promise.resolve(
      sucesso({ quemConvidou, lugar, alvo, nomesDosRetiros, expiraEm, emailMascarado: mascararEmail(convite.email) }),
    );
  };
}

function aceitarEmMemoria(convites: ConvitesPorChave): CanalDosConvites['aceitar'] {
  return ({ token, senha }) => {
    const convite = convites.get(token);
    if (convite?.situacao !== 'pendente') return Promise.resolve(falha({ codigo: 'convite_invalido' }));
    if (senha.length < TAMANHO_MINIMO_DA_SENHA) return Promise.resolve(falha({ codigo: 'senha_curta' }));
    trocar(convites, convite.id, 'aceito');
    return Promise.resolve(sucesso({ email: convite.email }));
  };
}

function criarEmMemoria(convites: ConvitesPorChave): CanalDosConvites['criar'] {
  return (pedido) => {
    const token = `token-${pedido.id}`;
    const expiraEm = '2026-12-09T15:00:00.000Z';
    const detalhes = { quemConvidou: 'Você', lugar: 'Fazenda', nomesDosRetiros: [] };
    convites.set(token, { ...pedido, ...detalhes, versao: 1, criadoPor: 'eu', expiraEm, situacao: 'pendente' });
    return Promise.resolve(sucesso({ id: pedido.id, token, expiraEm }));
  };
}

function criarCanalDosConvitesEmMemoria(convites: ConvitesPorChave): CanalDosConvites {
  return {
    abrir: abrirEmMemoria(convites),
    aceitar: aceitarEmMemoria(convites),
    criar: criarEmMemoria(convites),
    revogar: ({ id }) => {
      trocar(convites, id, 'revogado');
      return Promise.resolve(sucesso(null));
    },
    listarDaFazenda: (fazendaId) => {
      const daFazenda = [...convites.values()].filter(
        ({ alvo }) => alvo.tipo === 'fazenda' && alvo.fazendaId === fazendaId,
      );
      return Promise.resolve(sucesso(daFazenda.map(paraLista)));
    },
    listarDaMaxima: () => {
      const daMaxima = [...convites.values()].filter(({ alvo }) => alvo.tipo === 'maxima');
      return Promise.resolve(sucesso(daMaxima.map(paraLista)));
    },
  };
}

const CODIGO_PROVISORIO_EM_MEMORIA = '482913';

function criarCanalDasPessoasSemEmailEmMemoria(criadas: PedidoDaPessoaSemEmailNaFazenda[]): CanalDasPessoasSemEmail {
  return {
    criar: (pedido) => {
      const conferido = conferirPerfilERetiros(pedido.perfil, pedido.retiros);
      if (!conferido.ok) return Promise.resolve(conferido);
      const nome = validarNomeDeUsuario(pedido.nomeDeUsuario ?? sugerirNomeDeUsuario(pedido.nome));
      if (!nome.ok) return Promise.resolve(nome);
      if (criadas.some((criada) => criada.nomeDeUsuario === nome.valor)) {
        return Promise.resolve(falha({ codigo: 'usuario_em_uso' }));
      }
      criadas.push({ ...pedido, nomeDeUsuario: nome.valor });
      return Promise.resolve(sucesso({ nomeDeUsuario: nome.valor, codigo: CODIGO_PROVISORIO_EM_MEMORIA }));
    },
  };
}

function criarPreferenciasEmMemoria(leituraDosServicos: 'confirma' | 'falha'): PreferenciasDaConta {
  let guardadas: PreferenciasDoUsuario = PREFERENCIAS_SEM_ESCOLHA;
  return {
    ler: () => Promise.resolve(sucesso(guardadas)),
    salvar: (novas) => {
      if (novas.versao !== guardadas.versao) return Promise.resolve(falha({ codigo: 'registro_desatualizado' }));
      guardadas = { ...novas, versao: novas.versao + 1 };
      return Promise.resolve(sucesso(guardadas.versao));
    },
    lerServicos: () =>
      Promise.resolve(
        leituraDosServicos === 'falha'
          ? falha({ codigo: 'sem_sessao' })
          : sucesso({ servicos: { email: true, push: false, whatsapp: false }, temEmail: true }),
      ),
  };
}

export function criarAcessoEmMemoria(opcoes: OpcoesDoAcessoEmMemoria = {}) {
  const convites: ConvitesPorChave = new Map(opcoes.convites ?? []);
  const estado = { termo: opcoes.termo ?? 'aceito', senhaTrocada: '', linksPedidos: new Array<string>() };
  const pessoasSemEmail: PedidoDaPessoaSemEmailNaFazenda[] = [];
  const adaptadores: AdaptadoresDoAcesso = {
    convites: criarCanalDosConvitesEmMemoria(convites),
    pessoasSemEmail: criarCanalDasPessoasSemEmailEmMemoria(pessoasSemEmail),
    termo: {
      lerSituacao: () => Promise.resolve(sucesso(situacaoDoTermo(estado.termo))),
      aceitar: () => {
        estado.termo = 'aceito';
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
    preferencias: criarPreferenciasEmMemoria(opcoes.leituraDosServicos ?? 'confirma'),
  };
  return { adaptadores, convites, estado, pessoasSemEmail };
}
