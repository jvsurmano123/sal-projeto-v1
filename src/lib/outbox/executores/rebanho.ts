/**
 * Executores da outbox para o REBANHO: morte, nascimento e lote (criar,
 * editar, excluir), mais a reversão de nascimento feita offline.
 *
 * Cada executor envia UMA operação de forma idempotente:
 * - morte       → RPC `registrar_morte` com `p_idempotency_key` = id do item;
 * - nascimento  → RPC `registrar_nascimento` com a mesma chave (IDEMPOTENT = sucesso);
 * - lote_criar  → insert com o id gerado no cliente e `ignoreDuplicates`
 *                 (ON CONFLICT (id) DO NOTHING): reenviar nunca regrava a contagem;
 * - lote_editar → update SEM `animal_count` (o banco recusa mudar a quantidade fora
 *                 de RPC). Itens ANTIGOS ainda podem trazer `ajuste_quantidade`
 *                 no payload: nesse caso chama `ajustar_quantidade_lote` depois,
 *                 antes conferindo a contagem atual (CONFLITO_QUANTIDADE se o
 *                 lote mudou desde a leitura do formulário);
 * - lote_ajustar_quantidade → RPC `ajustar_quantidade_lote` (saldo ABSOLUTO, com a mesma conferência de contagem). É um
 *                 item PRÓPRIO que depende do `lote_editar` (issue #44): cada um
 *                 tem efeito otimista e estado (pendente/com problema) separados;
 * - lote_excluir → RPC `excluir_lote` (o banco decide apagar ou arquivar).
 *
 * Respostas `{success:false, code}` das RPCs:
 * - NAO_AUTENTICADO          → ErroSemSessao (espera a sessão, sem contar tentativa);
 * - CONFLITO_TENTE_NOVAMENTE → ErroTemporario (e deadlock/serialização do Postgres);
 * - qualquer outro code       → ErroPermanente com a mensagem do banco.
 *
 * Importa só `../erros` e `../tipos` (nunca o índice `@/lib/outbox`), para os
 * testes dos fluxos poderem simular a API pública sem quebrar os executores.
 */
import { supabase } from '@/lib/supabase';
import { idOuNulo } from '@/entities/lots/campos';
import { ehErroPastoOcupado, MENSAGEM_PASTO_OCUPADO } from '@/entities/lots/loteDoPasto';
import type { BirthInput, DeathInput } from '@/types';
import { ErroPermanente, ErroSemSessao, ErroTemporario } from '../erros';
import { classificarErroOutbox, motivoAmigavel } from '../classificacao';
import { ehDuplicidadeDeIdempotencia, erroDaResposta } from '../erroDaResposta';
import { exigirIdDeServidor } from '../idLocal';
import type { ContextoEnvio, EfeitoOtimista, Executor, ItemOutbox } from '../tipos';

// ─── Payloads ──────────────────────────────────────────────────────────────

export interface PayloadMorte {
  farm_id: string;
  /** `input.idempotency_key` é igual ao id do item (é o que vai para a RPC). */
  input: DeathInput;
  registered_by: string;
  registered_by_name: string;
  /** Só para a descrição na tela de Pendências. */
  lote_nome?: string;
}

export interface PayloadNascimento {
  farm_id: string;
  /** `input.idempotency_key` é igual ao id do item (é o que vai para a RPC). */
  input: BirthInput;
  registered_by: string;
  registered_by_name: string;
  /**
   * Lote ativo do pasto na hora do lançamento (visão otimista), para o efeito
   * local: `string` = os bezerros somam nesse lote; `null` = o pasto estava
   * vazio e o servidor vai criar "Bezerros - <pasto>"; ausente = desconhecido
   * (sem efeito local). O servidor decide de novo ao receber.
   */
  lote_previsto_id?: string | null;
  pasto_nome?: string;
}

/** Linha de `lots` para insert (sempre com o `id` gerado no cliente). */
export interface LoteNovo {
  id: string;
  farm_id: string;
  name: string;
  pasture_id: string | null;
  animal_count?: number;
  [campo: string]: unknown;
}

export interface PayloadLoteCriar {
  lote: LoteNovo;
}

export interface AjusteQuantidade {
  /** Novo saldo ABSOLUTO (a RPC não aceita delta nem chave de idempotência). */
  nova_quantidade: number;
  motivo: string;
  /**
   * Contagem do lote que o formulário leu ao abrir (a base do cálculo). O
   * executor só aplica o ajuste se o servidor ainda estiver nessa contagem;
   * senão vira conflito para o usuário revisar. Ausente em itens antigos.
   */
  quantidade_base?: number;
  /**
   * Ids dos itens da outbox cujo efeito já estava somado na `quantidade_base`
   * (o `_pendentes` do lote quando o formulário abriu). Só o delta de item
   * não enviado que está AQUI sai da conferência: item que falhou ANTES de o
   * formulário abrir já não estava na base. Ausente em itens antigos: desconta
   * todos os que falharam antes (comportamento anterior).
   */
  itens_na_base?: string[];
}

export interface PayloadLoteEditar {
  lote_id: string;
  farm_id?: string;
  /** Campos do update comum. `animal_count` é descartado antes do envio. */
  campos: Record<string, unknown>;
  /** Nome do lote na hora do lançamento (descrição). */
  nome?: string;
  /**
   * LEGADO (itens salvos antes da issue #44): o ajuste ia junto da edição, no
   * mesmo item. Itens novos usam `lote_ajustar_quantidade`. Mantido para os
   * itens já guardados no IndexedDB continuarem executando.
   */
  ajuste_quantidade?: AjusteQuantidade;
}

export interface PayloadLoteAjustarQuantidade extends AjusteQuantidade {
  lote_id: string;
  farm_id?: string;
  /** Nome do lote na hora do lançamento (descrição). */
  nome?: string;
  /** Veio junto de uma edição do lote (item `lote_editar` anterior): ajusta a mensagem de erro. */
  apos_edicao?: boolean;
}

export interface PayloadLoteExcluir {
  lote_id: string;
  farm_id?: string;
  motivo: string | null;
  /** Confirmação explícita do usuário para zerar os animais e arquivar. */
  zerar_animais: boolean;
  nome?: string;
}

export interface PayloadNascimentoReverter {
  birth_id: string;
  farm_id?: string;
  /** Lote do nascimento (do banco local na hora da reversão). Ausente em itens antigos: sem efeito local. */
  lot_id?: string | null;
  /** Soma dos `details` do nascimento: quantas cabeças saem do lote. */
  quantity?: number;
  lote_nome?: string;
  pasto_nome?: string;
}

// ─── Utilidades ────────────────────────────────────────────────────────────

interface RespostaRpc {
  success?: boolean;
  code?: string;
  message?: string;
}

/** SQLSTATE de conflito entre transações: vale tentar de novo. */
const CODIGOS_CONFLITO = new Set(['CONFLITO_TENTE_NOVAMENTE', '40001', '40P01']);

/** Mensagens em pt-BR para SQLSTATEs que `registrar_morte` devolve como `code`. */
function mensagemDeCodigoPostgres(codigo: string, mensagem: string): string {
  if (codigo === '23514') return 'O lote não tem animais suficientes para esta baixa.';
  if (codigo === '23503') return 'O registro aponta para um lote ou pasto que não existe mais.';
  if (codigo === '42501') return 'Sem permissão para gravar este registro.';
  return mensagem;
}

/**
 * Interpreta a resposta jsonb de uma RPC. Resolve em sucesso (ou nos códigos
 * de sucesso extra); senão lança o erro que diz ao núcleo o que fazer.
 */
function conferirResposta(
  data: unknown,
  padrao: string,
  sucessoExtra: ReadonlySet<string> = new Set(),
): RespostaRpc {
  const resposta = data as RespostaRpc | null;
  if (!resposta || typeof resposta !== 'object') {
    throw new ErroTemporario('O servidor não confirmou o registro. Vamos tentar de novo.', 'SEM_RESPOSTA');
  }
  const codigo = resposta.code ?? '';
  if (resposta.success || sucessoExtra.has(codigo)) return resposta;

  const mensagem = resposta.message || padrao;
  if (codigo === 'NAO_AUTENTICADO') throw new ErroSemSessao(mensagem, codigo);
  if (CODIGOS_CONFLITO.has(codigo)) throw new ErroTemporario(mensagem, codigo);
  throw new ErroPermanente(mensagemDeCodigoPostgres(codigo, mensagem), codigo || 'ERRO');
}

function totalDeBezerros(input: BirthInput): number {
  return (input.details ?? []).reduce((s, d) => s + (Number(d.quantity) || 0), 0);
}

function plural(n: number, um: string, varios: string): string {
  return `${n} ${n === 1 ? um : varios}`;
}

function dataCurta(dia: string | undefined): string {
  if (!dia || !/^\d{4}-\d{2}-\d{2}$/.test(dia)) return dia ?? '';
  const [a, m, d] = dia.split('-');
  return `${d}/${m}/${a}`;
}

/**
 * Tira de um update de lote tudo que ele não pode mandar ao banco: a
 * quantidade (só muda por RPC; mandar um valor velho desfaria mortes e
 * transferências), joins, id e farm_id. Pasto/suplemento vazio viram null.
 */
export function sanitizarUpdateDeLote(dados: Record<string, unknown>): Record<string, unknown> {
  const limpo: Record<string, unknown> = { ...dados };
  delete limpo.animal_count;
  delete limpo.pastures;
  delete limpo.supplements;
  delete limpo.id;
  delete limpo.farm_id;
  delete limpo._modo;
  delete limpo._pendentes;
  if ('pasture_id' in limpo) limpo.pasture_id = idOuNulo(limpo.pasture_id as string | null);
  if ('supplement_id' in limpo) limpo.supplement_id = idOuNulo(limpo.supplement_id as string | null);
  if (typeof limpo.name === 'string') limpo.name = limpo.name.trim();
  // undefined some no JSON; quem quer limpar o campo manda null
  for (const chave of Object.keys(limpo)) {
    if (limpo[chave] === undefined) delete limpo[chave];
  }
  return limpo;
}

/** Linha de insert sem marcas internas da fila antiga nem joins. */
function linhaDeInsert(lote: LoteNovo): Record<string, unknown> {
  const linha: Record<string, unknown> = { ...lote };
  delete linha._modo;
  delete linha._pendentes;
  delete linha.pastures;
  delete linha.supplements;
  for (const chave of Object.keys(linha)) {
    if (linha[chave] === undefined) delete linha[chave];
  }
  return linha;
}

interface ErroPostgrest {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
}

/** Erro do Postgres que não muda numa nova tentativa (vira ErroPermanente). */
const CODIGOS_POSTGRES_PERMANENTES = new Set(['23502', '23503', '23514', '22P02', '22007', '22003', '42501', 'PGRST204']);

/** Traduz erro do PostgREST num insert/update de lote. Erros de rede/5xx passam como estão. */
function tratarErroDeLote(error: ErroPostgrest, padrao: string, status?: number): never {
  const codigo = error.code ?? '';
  if (ehErroPastoOcupado(error)) throw new ErroPermanente(MENSAGEM_PASTO_OCUPADO, '23505');
  if (CODIGOS_POSTGRES_PERMANENTES.has(codigo)) {
    const mensagem =
      codigo === '42501'
        ? 'Sem permissão para alterar este lote.'
        : codigo === '23503'
          ? 'O lote aponta para um pasto ou suplemento que não existe mais.'
          : error.message || padrao;
    throw new ErroPermanente(mensagem, codigo);
  }
  if (CODIGOS_CONFLITO.has(codigo)) throw new ErroTemporario(error.message || padrao, codigo);
  // Rede, sessão, 5xx: o núcleo classifica (classificarErroDeSync)
  throw erroDaResposta(error, status);
}

// ─── Executores ────────────────────────────────────────────────────────────

const executorMorte: Executor<PayloadMorte> = {
  tipo: 'morte',
  rotulo: 'Morte',
  descrever(p) {
    const qtd = Number(p.input?.quantity) || 0;
    const partes = [plural(qtd, 'animal', 'animais')];
    if (p.lote_nome) partes.push(`Lote ${p.lote_nome}`);
    if (p.input?.death_date) partes.push(dataCurta(p.input.death_date));
    return partes.join(' · ');
  },
  async executar(p, item) {
    const input = p.input;
    exigirIdDeServidor(input.lot_id, 'um lote');
    const { data, error, status } = await supabase.rpc('registrar_morte', {
      p_farm_id: p.farm_id,
      p_lot_id: input.lot_id,
      p_quantity: input.quantity,
      p_death_date: input.death_date,
      p_cause: input.cause,
      p_cause_details: input.cause_details || null,
      p_notes: input.notes || null,
      p_registered_by: p.registered_by,
      p_registered_by_name: p.registered_by_name,
      p_idempotency_key: item.id,
      p_breed_id: input.breed_id || null,
      p_sex: input.sex || null,
    });
    // 23505 da idempotency_key = envio anterior já gravou (resposta se perdeu).
    if (error && ehDuplicidadeDeIdempotencia(error)) return;
    if (error) throw erroDaResposta(error, status);
    conferirResposta(data, 'O servidor recusou o registro da morte.', new Set(['IDEMPOTENT']));
  },
  entidadesUsadas: (p) => (p.input?.lot_id ? [p.input.lot_id] : []),
  efeitos: (p): EfeitoOtimista[] =>
    p.input?.lot_id ? [{ tipo: 'animais_lote', loteId: p.input.lot_id, delta: -(Number(p.input.quantity) || 0) }] : [],
  validarCorrecao(p) {
    const qtd = Number(p?.input?.quantity);
    if (!p?.input?.lot_id) return 'Escolha o lote.';
    if (!Number.isInteger(qtd) || qtd <= 0) return 'A quantidade precisa ser um número inteiro maior que zero.';
    if (!p.input.death_date) return 'Informe a data da morte.';
    if (!p.input.cause) return 'Informe a causa da morte.';
    return null;
  },
};

const executorNascimento: Executor<PayloadNascimento> = {
  tipo: 'nascimento',
  rotulo: 'Nascimento',
  descrever(p) {
    const total = totalDeBezerros(p.input);
    const partes = [plural(total, 'bezerro', 'bezerros')];
    if (p.pasto_nome) partes.push(`Pasto ${p.pasto_nome}`);
    if (p.input?.birth_date) partes.push(dataCurta(p.input.birth_date));
    return partes.join(' · ');
  },
  async executar(p, item) {
    const input = p.input;
    const { data, error, status } = await supabase.rpc('registrar_nascimento', {
      p_idempotency_key: item.id,
      p_farm_id: p.farm_id,
      p_pasture_id: input.pasture_id,
      p_birth_date: input.birth_date,
      p_details: (input.details ?? []).map((d) => ({ breed_id: d.breed_id, sex: d.sex, quantity: d.quantity })),
      p_notes: input.notes?.trim() || null,
    });
    // 23505 da idempotency_key = envio anterior já gravou. O 23505 do índice
    // lots_um_ativo_por_pasto (pasto ocupado) NÃO entra aqui: segue permanente.
    if (error && ehDuplicidadeDeIdempotencia(error)) return;
    if (error) throw erroDaResposta(error, status);
    conferirResposta(data, 'O servidor recusou o registro do nascimento.', new Set(['IDEMPOTENT']));
  },
  entidadesUsadas: (p) => (typeof p.lote_previsto_id === 'string' && p.lote_previsto_id ? [p.lote_previsto_id] : []),
  efeitos(p): EfeitoOtimista[] {
    const total = totalDeBezerros(p.input);
    if (typeof p.lote_previsto_id === 'string' && p.lote_previsto_id) {
      return [{ tipo: 'animais_lote', loteId: p.lote_previsto_id, delta: total }];
    }
    if (p.lote_previsto_id === null) {
      // Pasto vazio: o servidor cria "Bezerros - <pasto>". Até lá, um lote local provisório.
      const sexos = new Set((p.input.details ?? []).map((d) => d.sex));
      return [
        {
          tipo: 'lote_novo',
          lote: {
            id: `nascimento-${p.input.idempotency_key ?? p.input.pasture_id}`,
            // Id local (não é uuid): fora de qualquer seletor que alimente escrita.
            _provisorio: true,
            farm_id: p.farm_id,
            name: p.pasto_nome ? `Bezerros - ${p.pasto_nome}` : 'Bezerros',
            pasture_id: p.input.pasture_id,
            animal_count: total,
            animal_category: 'bezerro',
            animal_sex: sexos.size === 1 ? [...sexos][0] : null,
            breed_ids: [...new Set((p.input.details ?? []).map((d) => d.breed_id))],
          },
        },
      ];
    }
    return [];
  },
  validarCorrecao(p) {
    if (!p?.input?.pasture_id) return 'Escolha o pasto.';
    if (!p.input.birth_date) return 'Informe a data do nascimento.';
    const detalhes = p.input.details ?? [];
    if (detalhes.length === 0) return 'Informe ao menos uma raça, sexo e quantidade.';
    for (const d of detalhes) {
      const qtd = Number(d.quantity);
      if (!d.breed_id || (d.sex !== 'macho' && d.sex !== 'femea') || !Number.isInteger(qtd) || qtd <= 0) {
        return 'Cada item precisa de raça, sexo e quantidade inteira maior que zero.';
      }
    }
    return null;
  },
};

const executorLoteCriar: Executor<PayloadLoteCriar> = {
  tipo: 'lote_criar',
  rotulo: 'Novo lote',
  descrever(p) {
    const qtd = Number(p.lote?.animal_count) || 0;
    return `Lote ${p.lote?.name ?? ''} · ${plural(qtd, 'animal', 'animais')}`;
  },
  async executar(p) {
    const { error, status } = await supabase
      .from('lots')
      .upsert(linhaDeInsert(p.lote), { onConflict: 'id', ignoreDuplicates: true });
    if (!error) return;
    const e = error as ErroPostgrest;
    if (e.code === '23505' && !ehErroPastoOcupado(e)) {
      // 23505 da própria chave primária: o lote já foi criado num envio anterior
      return;
    }
    tratarErroDeLote(e, 'Não foi possível criar o lote.', status);
  },
  entidadesCriadas: (p) => (p.lote?.id ? [p.lote.id] : []),
  efeitos: (p): EfeitoOtimista[] => [
    { tipo: 'lote_novo', lote: { ...p.lote, animal_count: Number(p.lote.animal_count) || 0 } },
  ],
  validarCorrecao(p) {
    if (!p?.lote?.id) return 'Lote sem identificador.';
    if (!String(p.lote.name ?? '').trim()) return 'Informe o nome do lote.';
    const qtd = Number(p.lote.animal_count ?? 0);
    if (!Number.isInteger(qtd) || qtd < 0) return 'A quantidade precisa ser um número inteiro, zero ou maior.';
    return null;
  },
};

/**
 * Chama `ajustar_quantidade_lote` (versão da migração 0047): o servidor confere a
 * contagem que o usuário LEU (`p_quantidade_base`) e é idempotente pela chave
 * (`p_idempotency_key` = id do item). Base que não confere vira
 * `CONFLITO_QUANTIDADE` (nada é gravado); reenvio de um ajuste já aplicado volta
 * `IDEMPOTENT`, mesmo que outro aparelho tenha mexido no lote depois.
 *
 * Servidor ainda sem a 0047 (`PGRST202`): cai na conferência antiga feita aqui
 * (ler a contagem e chamar a RPC de 3 argumentos), que deixa uma janela pequena.
 */
async function enviarAjusteDeQuantidade(
  loteId: string,
  ajuste: AjusteQuantidade,
  itemId: string,
  ctx: ContextoEnvio | undefined,
): Promise<void> {
  const parametros: Record<string, unknown> = {
    p_lot_id: loteId,
    p_nova_quantidade: ajuste.nova_quantidade,
    p_motivo: ajuste.motivo?.trim() || null,
  };
  if (typeof ajuste.quantidade_base === 'number') {
    // A tela leu a contagem com o efeito de itens ainda não enviados; tira o dos que não chegam ao servidor.
    parametros.p_quantidade_base =
      ajuste.quantidade_base - (await deltaDeFalhosAnteriores(ctx, loteId, ajuste.itens_na_base));
  }
  parametros.p_idempotency_key = itemId;
  const { data, error, status } = await supabase.rpc('ajustar_quantidade_lote', parametros);
  if ((error as { code?: string } | null)?.code === 'PGRST202') {
    if (await ajusteJaAplicado(loteId, ajuste, ctx)) return;
    const legado = await supabase.rpc('ajustar_quantidade_lote', {
      p_lot_id: loteId,
      p_nova_quantidade: ajuste.nova_quantidade,
      p_motivo: ajuste.motivo?.trim() || null,
    });
    if (legado.error) throw erroDaResposta(legado.error, legado.status);
    conferirResposta(legado.data, 'Não foi possível ajustar a quantidade do lote.');
    return;
  }
  // `erroDaResposta` anexa o status HTTP: sem ele o erro cru cairia sempre em "temporário".
  if (error) throw erroDaResposta(error, status);
  conferirResposta(data, 'Não foi possível ajustar a quantidade do lote.', new Set(['IDEMPOTENT']));
}

function erroDeAjusteQuantidade(p: AjusteQuantidade): string | null {
  const n = Number(p.nova_quantidade);
  if (!Number.isInteger(n) || n < 0) return 'A quantidade precisa ser um número inteiro, zero ou maior.';
  if (!String(p.motivo ?? '').trim()) return 'Informe o motivo do ajuste da quantidade.';
  return null;
}

/**
 * A base lida pelo formulário inclui o efeito de itens ainda pendentes; se algum
 * deles falhou de vez, o servidor nunca recebeu esse efeito (não é conflito).
 */
async function deltaDeFalhosAnteriores(
  ctx: ContextoEnvio | undefined,
  loteId: string,
  itensNaBase?: string[],
): Promise<number> {
  const efeitos = (await ctx?.efeitosDeFalhosAnteriores?.()) ?? [];
  const naBase = itensNaBase ? new Set(itensNaBase) : null;
  return efeitos.reduce((s, e) => {
    if (e.tipo !== 'animais_lote' || e.loteId !== loteId) return s;
    // Com a lista, só conta o que a tela já tinha somado na base (borda do #34).
    if (naBase && !(e.itemId && naBase.has(e.itemId))) return s;
    return s + e.delta;
  }, 0);
}

/**
 * Antes de gravar QUALQUER coisa do ajuste: confere a contagem atual do servidor
 * (ver "RISCO CONHECIDO" em `enviarAjusteDeQuantidade`). Devolve `true` quando o
 * ajuste já foi aplicado num envio anterior (resposta perdida: não chama a RPC).
 * Lança `CONFLITO_QUANTIDADE` quando `quantidade_base` (contagem lida pelo
 * formulário) difere da atual: o lote mudou (morte, nascimento, transferência,
 * outro aparelho). Limitação restante: sobra a janela entre a leitura e a RPC;
 * idempotência de verdade (chave/esperado na RPC) exige migração.
 */
async function ajusteJaAplicado(
  loteId: string,
  ajuste: AjusteQuantidade,
  ctx: ContextoEnvio | undefined,
): Promise<boolean> {
  const { data, error, status } = await supabase.from('lots').select('animal_count').eq('id', loteId).maybeSingle();
  if (error) tratarErroDeLote(error as ErroPostgrest, 'Não foi possível ler a quantidade do lote.', status);
  const atual = (data as { animal_count?: number | null } | null)?.animal_count;
  if (typeof atual !== 'number') return false;
  if (atual === ajuste.nova_quantidade) return true;
  if (
    typeof ajuste.quantidade_base === 'number' &&
    ajuste.quantidade_base - (await deltaDeFalhosAnteriores(ctx, loteId, ajuste.itens_na_base)) !== atual
  ) {
    throw new ErroPermanente(
      'O lote mudou desde que você abriu o formulário; revise a contagem.',
      'CONFLITO_QUANTIDADE',
    );
  }
  return false;
}

const executorLoteEditar: Executor<PayloadLoteEditar> = {
  tipo: 'lote_editar',
  rotulo: 'Alteração de lote',
  descrever(p) {
    const nome = (typeof p.campos?.name === 'string' && p.campos.name.trim()) || p.nome || '';
    const base = nome ? `Lote ${nome}` : 'Lote';
    return p.ajuste_quantidade
      ? `${base} · quantidade para ${p.ajuste_quantidade.nova_quantidade}`
      : base;
  },
  async executar(p, item, ctx) {
    exigirIdDeServidor(p.lote_id, 'um lote');
    const campos = sanitizarUpdateDeLote(p.campos ?? {});
    if (Object.keys(campos).length > 0) {
      const { data, error, status } = await supabase.from('lots').update(campos).eq('id', p.lote_id).select('id');
      if (error) tratarErroDeLote(error as ErroPostgrest, 'Não foi possível alterar o lote.', status);
      if (Array.isArray(data) && data.length === 0) {
        throw new ErroPermanente('O lote não existe mais ou você não tem acesso a ele.', 'NAO_ENCONTRADO');
      }
    }

    // Itens antigos (antes da issue #44) ainda trazem o ajuste junto da edição.
    if (p.ajuste_quantidade) await enviarAjusteDeQuantidade(p.lote_id, p.ajuste_quantidade, item.id, ctx);
  },
  entidadesUsadas: (p) => (p.lote_id ? [p.lote_id] : []),
  efeitos(p): EfeitoOtimista[] {
    const campos = sanitizarUpdateDeLote(p.campos ?? {});
    if (p.ajuste_quantidade) campos.animal_count = p.ajuste_quantidade.nova_quantidade;
    return Object.keys(campos).length > 0 ? [{ tipo: 'lote_alterado', loteId: p.lote_id, campos }] : [];
  },
  validarCorrecao(p) {
    if (!p?.lote_id) return 'Lote sem identificador.';
    if ('name' in (p.campos ?? {}) && !String(p.campos.name ?? '').trim()) return 'Informe o nome do lote.';
    if (p.ajuste_quantidade) return erroDeAjusteQuantidade(p.ajuste_quantidade);
    return null;
  },
};

/** Ajuste manual da quantidade do lote: item próprio, depois da edição dos campos (issue #44). */
const executorLoteAjustarQuantidade: Executor<PayloadLoteAjustarQuantidade> = {
  tipo: 'lote_ajustar_quantidade',
  rotulo: 'Ajuste de quantidade do lote',
  descrever(p) {
    const base = p.nome ? `Lote ${p.nome}` : 'Lote';
    return `${base} · quantidade para ${p.nova_quantidade}`;
  },
  async executar(p, item, ctx) {
    // Guarda contra id local (lote provisório de nascimento): nunca vai ao servidor.
    // Obs.: no `lote_editar` essa mesma guarda só existe depois do #74 (que ainda não
    // foi mergeado); aqui ela vale desde já, usando o `idLocal.ts` idêntico ao do #74.
    exigirIdDeServidor(p.lote_id, 'um lote');
    try {
      // Base e idempotência são conferidas pelo servidor (0047), pela chave = id do item.
      await enviarAjusteDeQuantidade(p.lote_id, p, item.id, ctx);
    } catch (erro) {
      // Erro cru do PostgREST (400/403/404…) também é recusa definitiva: vale a mesma
      // mensagem, não só para `ErroPermanente` das respostas jsonb das RPCs.
      if (p.apos_edicao && classificarErroOutbox(erro) === 'permanente') {
        // A edição (nome, pasto…) é outro item e já subiu: avisa o que já foi aplicado.
        const codigo = erro instanceof ErroPermanente ? erro.codigo : (erro as { code?: string })?.code;
        throw new ErroPermanente(
          `A edição do lote já foi aplicada; só a quantidade não: ${motivoAmigavel(erro)}`,
          codigo,
        );
      }
      throw erro;
    }
  },
  entidadesUsadas: (p) => (p.lote_id ? [p.lote_id] : []),
  efeitos: (p): EfeitoOtimista[] => [
    { tipo: 'lote_alterado', loteId: p.lote_id, campos: { animal_count: p.nova_quantidade } },
  ],
  validarCorrecao(p) {
    if (!p?.lote_id) return 'Lote sem identificador.';
    return erroDeAjusteQuantidade(p);
  },
};

/** Códigos de `excluir_lote` que contam como feito (o lote já não está ativo). */
const EXCLUSAO_JA_FEITA = new Set(['LOTE_NAO_ENCONTRADO']);

const executorLoteExcluir: Executor<PayloadLoteExcluir> = {
  tipo: 'lote_excluir',
  rotulo: 'Exclusão de lote',
  descrever(p) {
    const base = p.nome ? `Lote ${p.nome}` : 'Lote';
    return p.zerar_animais ? `${base} · arquivar zerando os animais` : base;
  },
  async executar(p) {
    exigirIdDeServidor(p.lote_id, 'um lote');
    const { data, error, status } = await supabase.rpc('excluir_lote', {
      p_lot_id: p.lote_id,
      p_motivo: p.motivo?.trim() || null,
      p_zerar_animais: p.zerar_animais === true,
    });
    if (error) throw erroDaResposta(error, status);
    conferirResposta(data, 'Não foi possível excluir o lote.', EXCLUSAO_JA_FEITA);
  },
  entidadesUsadas: (p) => (p.lote_id ? [p.lote_id] : []),
  efeitos: (p): EfeitoOtimista[] => [{ tipo: 'lote_removido', loteId: p.lote_id }],
};

/**
 * Reversão de nascimento feita offline (só admin). O efeito local desconta do
 * lote as cabeças do nascimento (como `reverter_nascimento` faz no servidor).
 * Itens antigos, sem `lot_id`/`quantity`, seguem sem efeito.
 */
const executorNascimentoReverter: Executor<PayloadNascimentoReverter> = {
  tipo: 'nascimento_reverter',
  rotulo: 'Reversão de nascimento',
  descrever(p) {
    const qtd = Number(p.quantity) || 0;
    const base = qtd > 0 ? `Desfazer nascimento de ${qtd} ${qtd === 1 ? 'bezerro' : 'bezerros'}` : 'Desfazer nascimento';
    const onde = [p.pasto_nome, p.lote_nome].filter(Boolean).join(' · ');
    return onde ? `${base} · ${onde}` : base;
  },
  entidadesUsadas: (p) => (p.lot_id ? [p.lot_id] : []),
  efeitos(p): EfeitoOtimista[] {
    const qtd = Number(p.quantity) || 0;
    return p.lot_id && qtd > 0 ? [{ tipo: 'animais_lote', loteId: p.lot_id, delta: -qtd }] : [];
  },
  async executar(p) {
    const { data, error, status } = await supabase.rpc('reverter_nascimento', { p_birth_id: p.birth_id });
    // Sem chave de idempotência: um 23505 aqui (ex.: pasto de origem ocupado) é
    // conflito real, não "já aplicado". Reversão repetida volta como NAO_ENCONTRADO.
    if (error) throw erroDaResposta(error, status);
    // Já revertido (ou nunca chegou): nada a fazer
    conferirResposta(data, 'Não foi possível reverter o nascimento.', new Set(['NAO_ENCONTRADO']));
  },
};

export const executoresRebanho: Executor[] = [
  executorMorte,
  executorNascimento,
  executorLoteCriar,
  executorLoteEditar,
  executorLoteAjustarQuantidade,
  executorLoteExcluir,
  executorNascimentoReverter,
] as Executor[];

/** Tipos de operação deste módulo (os fluxos usam para filtrar pendências). */
export const TIPOS_REBANHO = {
  morte: 'morte',
  nascimento: 'nascimento',
  loteCriar: 'lote_criar',
  loteEditar: 'lote_editar',
  loteAjustarQuantidade: 'lote_ajustar_quantidade',
  loteExcluir: 'lote_excluir',
  nascimentoReverter: 'nascimento_reverter',
} as const;

export type ItemNascimento = ItemOutbox<PayloadNascimento>;
