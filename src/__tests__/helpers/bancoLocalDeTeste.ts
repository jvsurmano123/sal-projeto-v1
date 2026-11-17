/**
 * Apoio para testes do banco local: IndexedDB em memória (fake-indexeddb),
 * um banco novo por teste e um pacote de campo falso coerente.
 *
 * Uso:
 *   beforeEach(() => usarBancoLocalDeTeste());
 *   await gravarPacote(criarPacoteFalso({ farmId, userId }), { farmId, userId });
 */
import 'fake-indexeddb/auto';
import { BancoLocal, trocarBancoLocalParaTeste, VERSAO_PACOTE, type PacoteDeCampo } from '@/lib/bancoLocal';

let contador = 0;

/** Troca o banco do app por um novo, vazio, com nome único. Devolve o banco. */
export function usarBancoLocalDeTeste(): BancoLocal {
  contador += 1;
  const banco = new BancoLocal(`sal-campo-teste-${contador}-${Math.random().toString(36).slice(2)}`);
  trocarBancoLocalParaTeste(banco);
  return banco;
}

export const FAZENDA_A = 'fazenda-a';
export const FAZENDA_B = 'fazenda-b';
export const ADMIN_A = 'admin-a';
export const CAPATAZ_A = 'capataz-a';

export interface OpcoesPacoteFalso {
  farmId?: string;
  userId?: string;
  role?: PacoteDeCampo['perfil']['role'];
  retiroIds?: string[];
  /** Data do servidor (ISO). Padrão: agora. */
  geradoEm?: string;
  /** Sobrescreve conjuntos inteiros (ex.: `{ lots: [] }`). */
  conjuntos?: Partial<Record<string, Record<string, unknown>[]>>;
}

/**
 * Pacote com 1 fazenda, 2 retiros, 3 pastos, 2 lotes ativos e 1 arquivado,
 * 1 suplemento, 2 raças, equipe, 1 distribuição, 1 morte, 1 nascimento e 1
 * transferência. Os ids levam o prefixo da fazenda (`fazenda-a:lote-1`) para os
 * testes de isolamento enxergarem de onde veio cada linha.
 */
export function criarPacoteFalso(opcoes: OpcoesPacoteFalso = {}): PacoteDeCampo {
  const farmId = opcoes.farmId ?? FAZENDA_A;
  const userId = opcoes.userId ?? ADMIN_A;
  const role = opcoes.role ?? 'admin';
  const id = (s: string) => `${farmId}:${s}`;
  const agora = opcoes.geradoEm ?? new Date().toISOString();
  const hoje = agora.slice(0, 10);

  const base: Record<string, Record<string, unknown>[]> = {
    farms: [{ id: farmId, name: `Fazenda ${farmId}`, owner_id: userId, bag_weight_kg: 30, vehicle_capacity_kg: 1000, created_at: agora }],
    retiros: [
      { id: id('retiro-1'), farm_id: farmId, name: 'Retiro Sede' },
      { id: id('retiro-2'), farm_id: farmId, name: 'Retiro Fundo' },
    ],
    pastures: [
      { id: id('pasto-1'), retiro_id: id('retiro-1'), name: 'Pasto 1', geometry: null, capacity: 100 },
      { id: id('pasto-2'), retiro_id: id('retiro-1'), name: 'Pasto 2', geometry: null, capacity: 80 },
      { id: id('pasto-3'), retiro_id: id('retiro-2'), name: 'Pasto 10', geometry: null, capacity: 50 },
    ],
    supplements: [{ id: id('sup-1'), farm_id: farmId, name: 'Proteinado', consumption_g_day: 100 }],
    breeds: [
      { id: id('raca-1'), farm_id: farmId, name: 'Nelore' },
      { id: id('raca-2'), farm_id: farmId, name: 'Angus' },
    ],
    lots: [
      { id: id('lote-1'), farm_id: farmId, name: 'Lote Recria', pasture_id: id('pasto-1'), supplement_id: id('sup-1'), animal_count: 40, arquivado_em: null, animais_ao_arquivar: 0, created_at: agora },
      { id: id('lote-2'), farm_id: farmId, name: 'Lote Engorda', pasture_id: id('pasto-3'), supplement_id: id('sup-1'), animal_count: 25, arquivado_em: null, animais_ao_arquivar: 0, created_at: agora },
      { id: id('lote-3'), farm_id: farmId, name: 'Lote Vendido', pasture_id: null, supplement_id: null, animal_count: 0, arquivado_em: agora, animais_ao_arquivar: 12, created_at: agora },
    ],
    profiles: [
      { id: userId, farm_id: farmId, role, full_name: 'Usuário Logado', created_at: agora },
      { id: id('peao-1'), farm_id: farmId, role: 'cowboy', full_name: 'Peão Um', created_at: agora },
    ],
    retiro_capatazes: (opcoes.retiroIds ?? []).map((retiroId, i) => ({ id: id(`rc-${i}`), profile_id: userId, retiro_id: retiroId })),
    distribuicoes: [
      { id: id('dist-1'), lot_id: id('lote-1'), amount_delivered_kg: 120, delivery_date: `${hoje}T10:00:00Z`, delivered_by: userId },
    ],
    mortes: [
      { id: id('morte-1'), farm_id: farmId, lot_id: id('lote-1'), quantity: 1, death_date: hoje, cause: 'doenca', registered_by: userId, registered_by_name: 'Usuário Logado', created_at: agora },
    ],
    nascimentos: [
      {
        id: id('nasc-1'), farm_id: farmId, pasture_id: id('pasto-1'), lot_id: id('lote-1'), birth_date: hoje, quantity: 2,
        registered_by: userId, registered_by_name: 'Usuário Logado', created_at: agora,
        details: [{ id: id('det-1'), birth_id: id('nasc-1'), breed_id: id('raca-1'), sex: 'macho', quantity: 2 }],
      },
    ],
    transferencias: [
      {
        id: id('transf-1'), farm_id: farmId, pasture_origem_id: id('pasto-2'), tipo: 'total', quantidade_total: 10,
        destinos: [{ pasture_destino_id: id('pasto-1'), quantidade: 10 }], usuario_id: userId, usuario_nome: 'Usuário Logado',
        status: 'concluida', created_at: agora,
      },
    ],
    pastos_disponiveis: [
      { id: id('pasto-1'), nome: 'Pasto 1', capacidade: 100, localizacao: null, lote_id: id('lote-1'), lote_quantidade: 40, lote_tipo_animal: null, lote_nome: 'Lote Recria', bloqueado_por: null, bloqueado_nome: null, bloqueio_expira: null, retiro_nome: 'Retiro Sede', retiro_id: id('retiro-1'), farm_id: farmId },
      { id: id('pasto-2'), nome: 'Pasto 2', capacidade: 80, localizacao: null, lote_id: null, lote_quantidade: null, lote_tipo_animal: null, lote_nome: null, bloqueado_por: null, bloqueado_nome: null, bloqueio_expira: null, retiro_nome: 'Retiro Sede', retiro_id: id('retiro-1'), farm_id: farmId },
    ],
    pasture_assessments: [],
    confinement_data: [],
    replacement_data: [],
  };

  return {
    versao: VERSAO_PACOTE,
    gerado_em: agora,
    farm_id: farmId,
    user_id: userId,
    perfil: { id: userId, farm_id: farmId, role, full_name: 'Usuário Logado', retiro_ids: opcoes.retiroIds ?? [] },
    janelas: {},
    ...base,
    ...opcoes.conjuntos,
  };
}
