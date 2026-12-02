import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { urlDoBancoLocal } from './semear-banco.mjs';
import { idDeterministico } from './importar-app-atual.mjs';
import { resolverDestino } from './importacao-app-atual/destino.mjs';
import { criarExecutorDeSql } from './importacao-app-atual/psql.mjs';
import { literal } from './importacao-app-atual/sql.mjs';

export const PAPEIS_DA_LISTA = ['gestor', 'diretoria', 'diretoria_tecnica'];

const temTexto = (texto) => typeof texto === 'string' && texto.trim() !== '';
const normalizar = (texto) => texto.trim().toLowerCase();

function problemaDoItem(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return 'não é um objeto { email, papel, regiao }';
  if (!temTexto(item.email) || !item.email.includes('@')) return 'e-mail ausente ou inválido';
  if (!PAPEIS_DA_LISTA.includes(item.papel)) {
    return item.papel === 'consultor'
      ? 'consultor vem da importação (perfil controller), não da lista'
      : `papel precisa ser ${PAPEIS_DA_LISTA.join(', ')}`;
  }
  if (item.papel === 'gestor' && !temTexto(item.regiao)) return 'gestor precisa da região';
  if (item.papel !== 'gestor' && item.regiao !== undefined && item.regiao !== null) {
    return 'diretoria e diretoria técnica não têm região';
  }
  return null;
}

export function validarListaDaEquipe(lista) {
  if (!Array.isArray(lista) || lista.length === 0) {
    return { ok: false, erros: ['a lista precisa ser um array JSON com pelo menos uma pessoa'] };
  }
  const erros = [];
  const vistos = new Set();
  const itens = [];
  lista.forEach((item, indice) => {
    const posicao = indice + 1;
    const problema = problemaDoItem(item);
    if (problema) {
      erros.push(`item ${posicao}: ${problema}`);
      return;
    }
    const regiao = item.papel === 'gestor' ? item.regiao.trim().replace(/\s+/g, ' ') : null;
    const chave = `${normalizar(item.email)}|${item.papel}|${regiao ? normalizar(regiao) : ''}`;
    if (vistos.has(chave)) {
      erros.push(`item ${posicao}: repete uma pessoa com o mesmo papel e região`);
      return;
    }
    vistos.add(chave);
    itens.push({ posicao, email: item.email.trim(), papel: item.papel, regiao });
  });
  return erros.length > 0 ? { ok: false, erros } : { ok: true, itens };
}

export function consultaDaEquipe(itens) {
  return `SET TRANSACTION READ ONLY;
SET LOCAL search_path = '';
SELECT coalesce(json_agg(json_build_object(
  'posicao', x.posicao,
  'logins', (SELECT count(*) FROM auth.users au WHERE lower(btrim(au.email)) = lower(x.email)),
  'usuarioId', u.id,
  'nome', coalesce(nullif(btrim(p.full_name), ''), nullif(btrim(u.raw_user_meta_data ->> 'full_name'), '')),
  'usuarioTipo', cu.tipo,
  'usuarioAtivo', cu.ativo,
  'emailEmUsoPorOutro', EXISTS (SELECT 1 FROM central.usuario o WHERE o.id <> u.id AND lower(btrim(o.email)) = lower(x.email)),
  'regiaoExistente', (SELECT r.nome FROM central.regiao r WHERE lower(btrim(r.nome)) = lower(x.regiao) LIMIT 1)
) ORDER BY x.posicao), '[]'::json)
FROM jsonb_to_recordset(${literal(JSON.stringify(itens))}::jsonb) AS x(posicao int, email text, regiao text)
LEFT JOIN LATERAL (SELECT au.id, au.raw_user_meta_data FROM auth.users au
                   WHERE lower(btrim(au.email)) = lower(x.email) ORDER BY au.id LIMIT 1) u ON true
LEFT JOIN public.profiles p ON p.id = u.id
LEFT JOIN central.usuario cu ON cu.id = u.id;
`;
}

function problemaDaPessoa(pessoa) {
  if (pessoa.logins === 0) return 'não tem login no Auth: convide a pessoa antes';
  if (pessoa.logins > 1) return 'o e-mail tem mais de um login no Auth';
  if (pessoa.usuarioTipo === 'fazenda') return 'é usuário de fazenda no central, não da equipe Máxima';
  if (pessoa.usuarioAtivo === false) return 'está inativo no central';
  if (!pessoa.usuarioTipo && pessoa.emailEmUsoPorOutro) return 'o e-mail já é de outro usuário do central';
  if (!pessoa.usuarioTipo && !temTexto(pessoa.nome)) return 'não tem nome no cadastro do app atual';
  return null;
}

export function planejarEquipeDefinida({ itens, pessoas, gerarId }) {
  const pessoaDaPosicao = new Map(pessoas.map((pessoa) => [pessoa.posicao, pessoa]));
  const erros = [];
  const regioes = new Map();
  const linhas = [];
  for (const item of itens) {
    const pessoa = pessoaDaPosicao.get(item.posicao);
    const problema = pessoa ? problemaDaPessoa(pessoa) : 'não foi lido do banco';
    if (problema) {
      erros.push(`item ${item.posicao}: ${problema}`);
      continue;
    }
    let regiao = null;
    if (item.regiao) {
      const chave = normalizar(item.regiao);
      if (!regioes.has(chave)) {
        regioes.set(chave, {
          id: gerarId(`regiao:${chave}`),
          nome: pessoa.regiaoExistente ?? item.regiao,
          nova: !pessoa.regiaoExistente,
        });
      }
      regiao = regioes.get(chave).nome;
    }
    linhas.push({
      equipeId: gerarId(`equipe_maxima:${pessoa.usuarioId}:${item.papel}:${regiao ? normalizar(regiao) : ''}`),
      usuarioId: pessoa.usuarioId,
      nome: pessoa.usuarioTipo ? null : pessoa.nome.trim(),
      email: item.email,
      papel: item.papel,
      regiao,
    });
  }
  if (erros.length > 0) return { ok: false, erros };
  return {
    ok: true,
    regioesNovas: [...regioes.values()].filter((regiao) => regiao.nova).map(({ id, nome }) => ({ id, nome })),
    linhas,
  };
}

export function gravacaoDaEquipe({ regioesNovas, linhas }) {
  return `SET LOCAL search_path = '';
CREATE TEMP TABLE equipe_definida ON COMMIT DROP AS
SELECT * FROM jsonb_to_recordset(${literal(JSON.stringify(linhas))}::jsonb)
  AS x("equipeId" uuid, "usuarioId" uuid, nome text, email text, papel text, regiao text);
CREATE TEMP TABLE contagem (item text, total bigint) ON COMMIT DROP;

WITH novo AS (
  INSERT INTO central.usuario (id, nome, email, tipo, dois_fatores_obrigatorio)
  SELECT DISTINCT ON (e."usuarioId") e."usuarioId", e.nome, e.email, 'maxima', true
  FROM pg_temp.equipe_definida e WHERE e.nome IS NOT NULL
  ON CONFLICT DO NOTHING RETURNING 1)
INSERT INTO pg_temp.contagem SELECT 'usuarios_criados', count(*) FROM novo;

WITH nova AS (
  INSERT INTO central.regiao (id, nome)
  SELECT x.id, x.nome FROM jsonb_to_recordset(${literal(JSON.stringify(regioesNovas))}::jsonb) AS x(id uuid, nome text)
  ON CONFLICT DO NOTHING RETURNING 1)
INSERT INTO pg_temp.contagem SELECT 'regioes_criadas', count(*) FROM nova;

WITH novo AS (
  INSERT INTO central.equipe_maxima (id, usuario_id, papel, regiao_id)
  SELECT e."equipeId", e."usuarioId", e.papel, (SELECT r.id FROM central.regiao r WHERE r.nome = e.regiao)
  FROM pg_temp.equipe_definida e
  ON CONFLICT DO NOTHING RETURNING 1)
INSERT INTO pg_temp.contagem SELECT 'papeis_criados', count(*) FROM novo;

DO $conferir$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_temp.equipe_definida e
    WHERE NOT EXISTS (
      SELECT 1 FROM central.equipe_maxima m
      JOIN central.usuario u ON u.id = m.usuario_id AND u.tipo = 'maxima' AND u.ativo
      WHERE m.usuario_id = e."usuarioId" AND m.papel = e.papel
        AND m.regiao_id IS NOT DISTINCT FROM (SELECT r.id FROM central.regiao r WHERE r.nome = e.regiao))
  ) THEN
    RAISE EXCEPTION 'equipe: uma pessoa da lista não ficou com o papel no central';
  END IF;
END
$conferir$;

SELECT json_object_agg(c.item, c.total) FROM pg_temp.contagem c;
`;
}

export function definirEquipe({ url, lista, ambiente = {}, executar, gerarId = idDeterministico }) {
  const destino = resolverDestino(url, ambiente);
  if (!destino.ok) return { ok: false, erro: `recusado: ${destino.erro}` };
  const validacao = validarListaDaEquipe(lista);
  if (!validacao.ok) return { ok: false, erro: `lista recusada, nada foi gravado:\n  ${validacao.erros.join('\n  ')}` };

  const rodarSql = criarExecutorDeSql(destino.conexao, executar);
  const leitura = rodarSql(consultaDaEquipe(validacao.itens));
  if (!leitura.ok) return { ok: false, erro: `a leitura da equipe falhou em ${destino.destino}.` };

  const plano = planejarEquipeDefinida({ itens: validacao.itens, pessoas: JSON.parse(leitura.saida), gerarId });
  if (!plano.ok) return { ok: false, erro: `lista recusada, nada foi gravado:\n  ${plano.erros.join('\n  ')}` };

  const gravacao = rodarSql(gravacaoDaEquipe(plano));
  if (!gravacao.ok) return { ok: false, erro: `a gravação da equipe falhou em ${destino.destino} e foi desfeita.` };
  return {
    ok: true,
    ambiente: destino.ambiente,
    destino: destino.destino,
    naLista: plano.linhas.length,
    contagens: JSON.parse(gravacao.saida),
  };
}

export function lerListaDaEquipe(caminho, ler = readFileSync) {
  if (!temTexto(caminho)) {
    return { ok: false, erro: 'informe o arquivo da lista: pnpm equipe:definir caminho/da/lista.json (ou EQUIPE_ARQUIVO).' };
  }
  try {
    return { ok: true, lista: JSON.parse(ler(caminho, 'utf8')) };
  } catch {
    return { ok: false, erro: 'não consegui ler o arquivo da lista como JSON.' };
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arquivo = lerListaDaEquipe(process.argv[2] ?? process.env.EQUIPE_ARQUIVO);
  const resultado = arquivo.ok
    ? definirEquipe({ url: process.env.BANCO_URL || urlDoBancoLocal(process.env), lista: arquivo.lista, ambiente: process.env })
    : arquivo;
  if (!resultado.ok) {
    console.error(`ERRO: ${resultado.erro}`);
    process.exit(1);
  }
  const { usuarios_criados: usuarios, regioes_criadas: regioes, papeis_criados: papeis } = resultado.contagens;
  console.log(`ok: equipe Máxima definida pela lista do dono (${resultado.ambiente}, ${resultado.destino})`);
  console.log(`  papéis na lista: ${resultado.naLista} · criados agora: ${papeis} · já existiam: ${resultado.naLista - papeis}`);
  console.log(`  usuários criados: ${usuarios} · regiões criadas: ${regioes}`);
}
