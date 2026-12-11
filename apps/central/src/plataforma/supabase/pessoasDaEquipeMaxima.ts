import { clientesQueSaemDoMembro, ehPapelNaEquipeMaxima } from '@central/dominio';
import type {
  AlcanceNaEquipeMaxima,
  PessoaDaEquipeMaxima,
  PessoasDaEquipeMaximaDeExemplo,
} from '../../funcionalidades/gestao-regional/portas.ts';
import { nomeDaRegiao, type LinhasDaRegiao } from './regiaoDaGestao.ts';
import { usuarioDaEquipeDesativado } from './semConsultorDaRegiao.ts';

type LugarDaLinha = LinhasDaRegiao['equipe'][number];

function lugaresDe(linhas: LinhasDaRegiao, usuarioId: string): ReadonlyArray<LugarDaLinha> {
  return linhas.equipe.filter(({ usuario_id }) => usuario_id === usuarioId);
}

function lugarPrincipal(lugares: ReadonlyArray<LugarDaLinha>): LugarDaLinha | undefined {
  return lugares.find(({ ativo }) => ativo) ?? lugares[0];
}

function atribuicoesAbertas(linhas: LinhasDaRegiao) {
  return linhas.atribuicoes
    .filter(({ fim }) => fim === null || fim > linhas.hoje)
    .map(({ cliente_id, consultor_id }) => ({ clienteId: cliente_id, consultorId: consultor_id }));
}

function regiaoTemGestorAlemDe(linhas: LinhasDaRegiao, regiaoId: string | null, usuarioId: string) {
  if (regiaoId === null) return false;
  return linhas.equipe.some(
    ({ usuario_id, papel, regiao_id, ativo }) =>
      ativo &&
      papel === 'gestor' &&
      regiao_id === regiaoId &&
      usuario_id !== usuarioId &&
      linhas.usuarios.some((usuario) => usuario.id === usuario_id && usuario.ativo),
  );
}

function pessoaDaEquipe(
  linhas: LinhasDaRegiao,
  usuario: LinhasDaRegiao['usuarios'][number],
  abertas: ReadonlyArray<{ readonly clienteId: string; readonly consultorId: string }>,
): PessoaDaEquipeMaxima | null {
  const lugar = lugarPrincipal(lugaresDe(linhas, usuario.id));
  if (lugar === undefined || !ehPapelNaEquipeMaxima(lugar.papel)) return null;
  return {
    usuarioId: usuario.id,
    nome: usuario.nome,
    papel: lugar.papel,
    regiaoId: lugar.regiao_id,
    regiao: linhas.regioes.find(({ id }) => id === lugar.regiao_id)?.nome ?? null,
    ativo: usuario.ativo,
    clientes: clientesQueSaemDoMembro(abertas, usuario.id),
    regiaoTemGestor: regiaoTemGestorAlemDe(linhas, lugar.regiao_id, usuario.id),
  };
}

function meusLugaresAtivos(linhas: LinhasDaRegiao) {
  if (usuarioDaEquipeDesativado(linhas, linhas.eu)) return [];
  return lugaresDe(linhas, linhas.eu).filter(({ ativo }) => ativo);
}

function regioesQueGerencio(linhas: LinhasDaRegiao): ReadonlyArray<string> {
  return meusLugaresAtivos(linhas).flatMap(({ papel, regiao_id }) =>
    papel === 'gestor' && regiao_id !== null ? [regiao_id] : [],
  );
}

function alcanceDe(linhas: LinhasDaRegiao): AlcanceNaEquipeMaxima {
  if (meusLugaresAtivos(linhas).some(({ papel }) => papel === 'diretoria')) return 'diretoria';
  return regioesQueGerencio(linhas).length > 0 ? 'gestor' : 'leitura';
}

export function pessoasDaEquipeMaxima(linhas: LinhasDaRegiao): PessoasDaEquipeMaximaDeExemplo {
  const abertas = atribuicoesAbertas(linhas);
  const pessoas = linhas.usuarios
    .flatMap((usuario) => {
      const pessoa = pessoaDaEquipe(linhas, usuario, abertas);
      return pessoa === null ? [] : [pessoa];
    })
    .toSorted((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  return {
    origem: 'banco',
    regiao: nomeDaRegiao(linhas),
    eu: linhas.eu,
    alcance: alcanceDe(linhas),
    regioesQueGerencio: regioesQueGerencio(linhas),
    regioes: linhas.regioes.toSorted((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    pessoas,
  };
}
