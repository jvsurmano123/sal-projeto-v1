import { validarUrlLocal } from '../semear-banco.mjs';

export const REF_DE_PRODUCAO = 'vyqhrmmhimrrmdufnzdn';
export const APROVACAO_DE_PRODUCAO =
  /^https:\/\/github\.com\/jvsurmano123\/sal-projeto-v1\/issues\/357#issuecomment-\d+$/;

const HOST_DIRETO = /^db\.([a-z0-9]{20})\.supabase\.co$/;
const HOST_DO_POOLER = /^aws-[0-9]+-[a-z0-9-]+\.pooler\.supabase\.com$/;
const USUARIO_DO_POOLER = /^postgres\.([a-z0-9]{20})$/;
const AUTORIDADE_AMBIGUA = /@.*@|,/;
const PARAMETROS_QUE_TROCAM_O_HOST = ['host', 'hostaddr', 'service'];

const recusar = (erro) => ({ ok: false, erro });

const refDoProjeto = (endereco) => {
  const direto = HOST_DIRETO.exec(endereco.hostname);
  if (direto) return direto[1];
  if (!HOST_DO_POOLER.test(endereco.hostname)) return null;
  const usuario = USUARIO_DO_POOLER.exec(decodeURIComponent(endereco.username));
  return usuario ? usuario[1] : null;
};

const conexaoRemota = (endereco) => ({
  host: endereco.hostname,
  porta: endereco.port || '5432',
  usuario: decodeURIComponent(endereco.username),
  senha: decodeURIComponent(endereco.password),
  banco: decodeURIComponent(endereco.pathname.slice(1)) || 'postgres',
  ssl: true,
});

export function lerServidorRemoto(url) {
  let endereco;
  try {
    endereco = new URL(url);
  } catch {
    return recusar('BANCO_URL não é uma URL válida.');
  }
  const autoridade = url.slice(url.indexOf('//') + 2).split(/[/?#]/)[0];
  if (
    AUTORIDADE_AMBIGUA.test(autoridade) ||
    PARAMETROS_QUE_TROCAM_O_HOST.some((nome) => endereco.searchParams.has(nome))
  ) {
    return recusar('BANCO_URL ambígua: um só servidor, sem trocar o host por parâmetro.');
  }

  const ref = refDoProjeto(endereco);
  if (!ref) return recusar('o servidor não é local nem um projeto Supabase reconhecido.');
  return { ok: true, ref, conexao: conexaoRemota(endereco) };
}

export function resolverDestino(url, ambiente = {}) {
  const local = validarUrlLocal(url);
  if (local.ok) return { ok: true, ambiente: 'local', destino: local.destino, conexao: local.conexao };

  const remoto = lerServidorRemoto(url);
  if (!remoto.ok) return remoto;
  const { ref } = remoto;
  const destino = `projeto ${ref}`;

  if (ambiente.IMPORTACAO_AMBIENTE === 'homologacao') {
    if (ref === REF_DE_PRODUCAO) return recusar('o projeto informado como homologação é o de produção.');
    if (ambiente.IMPORTACAO_HOMOLOGACAO_REF !== ref) {
      return recusar('IMPORTACAO_HOMOLOGACAO_REF precisa ser o mesmo projeto da BANCO_URL.');
    }
    return { ok: true, ambiente: 'homologacao', destino, conexao: remoto.conexao };
  }

  if (ambiente.IMPORTACAO_AMBIENTE === 'producao') {
    if (ref !== REF_DE_PRODUCAO)
      return recusar('IMPORTACAO_AMBIENTE=producao, mas a BANCO_URL não é o projeto de produção.');
    if (!APROVACAO_DE_PRODUCAO.test(ambiente.IMPORTACAO_APROVACAO ?? '')) {
      return recusar('produção só com IMPORTACAO_APROVACAO apontando a aprovação do dono registrada na issue #357.');
    }
    return {
      ok: true,
      ambiente: 'producao',
      destino,
      conexao: remoto.conexao,
      aprovacao: ambiente.IMPORTACAO_APROVACAO,
    };
  }

  return recusar(
    'o banco não é local: só roda em homologação (IMPORTACAO_AMBIENTE=homologacao) ou com a aprovação de produção (#357).',
  );
}
