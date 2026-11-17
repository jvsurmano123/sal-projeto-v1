export interface Farm {
  id: string;
  name: string;
  owner_id: string;
  bag_weight_kg: number;
  vehicle_capacity_kg: number;
  created_at: string;
}

export interface Breed {
  id: string;
  farm_id: string;
  name: string;
  created_at?: string;
}

export interface Profile {
  id: string;
  farm_id: string | null;
  role: 'admin' | 'controller' | 'foreman' | 'cowboy' | 'supplementer' | 'viewer';
  full_name: string;
  email?: string;
  whatsapp_number?: string;
  theme_preference?: 'light' | 'dark' | 'auto';
  created_at: string;
  retiro_ids?: string[];
}

export interface Retiro {
  id: string;
  farm_id: string;
  name: string;
}

export interface Pasture {
  id: string;
  retiro_id: string;
  name: string;
  geometry: any; // GeoJSON
  capacity: number;
  // Agronomic fields
  total_area_ha?: number;
  effective_area_pct?: number;
  grass_type?: string;
  grass_species?: string;
  grass_growth_profile?: string;
  pasture_height_cm?: number;
  trough_area_m2?: number;
  trough_quality?: string;
  water_source_type?: string;
  infestation_level?: number;
  weed_profile?: string;
  fence_type?: string;
  fence_condition?: string;
  is_agriculture?: boolean;
  crop_type?: string;
  animal_category?: string;
  animal_sex?: string;
}

export interface Supplement {
  id: string;
  farm_id: string;
  name: string;
  consumption_g_day: number;
  animal_category?: string;
  description?: string;
  valid_from_month?: number;
  valid_to_month?: number;
  updated_at?: string;
  created_at?: string;
}

export interface Lot {
  id: string;
  farm_id: string;
  name: string;
  pasture_id: string | null;
  supplement_id: string | null;
  animal_count: number;
  animal_category?: string;
  animal_sex?: 'macho' | 'femea';
  average_weight_kg?: number;
  breed_ids?: string[];
  created_at?: string;
  /** Preenchido quando o lote foi arquivado (excluído com histórico). Ver entities/lots/arquivamento. */
  arquivado_em?: string | null;
  arquivado_por?: string | null;
  motivo_arquivamento?: string | null;
  /** Animais que o lote tinha ao ser arquivado (o arquivamento zera animal_count). 0 para lote ativo. */
  animais_ao_arquivar?: number | null;
  // Computed field
  weekly_consumption_kg?: number;
}

export interface Reservoir {
  id: string;
  pasture_id: string;
  name: string;
  capacity_kg: number;
}

export interface DistributionLog {
  id: string;
  lot_id: string;
  reservoir_id?: string | null;
  amount_delivered_kg: number;
  delivery_date: string;
  delivered_by: string;
  
  // New fields for simplified flow
  cocho_quality?: 'good' | 'bad';
  has_reservoir?: boolean;
  reservoir_bags_before?: number;
  reservoir_bags_added?: number;
  cocho_bags_added?: number;

  // Observação opcional do usuário no campo
  notes?: string | null;
  
  // Legacy fields (deprecated - kept for historical data)
  had_salt?: boolean;
  has_cocho?: boolean;
  cocho_before_photo_url?: string | null;
  cocho_after_photo_url?: string | null;
  reservoir_before_photo_url?: string | null;
  reservoir_after_photo_url?: string | null;
  cocho_photo_url?: string | null;
  reservoir_photo_url?: string | null;
  
  latitude?: number;
  longitude?: number;
  created_at?: string;
}

export interface DeliverySchedule {
  id: string;
  farm_id: string;
  retiro_id: string;
  schedule_date: string;
  truck_capacity_kg: number;
  responsible_id: string;
  status: 'pending' | 'in_progress' | 'completed';
  created_at: string;
}

export interface DeliveryStop {
  id: string;
  schedule_id: string;
  pasture_id: string;
  lot_id: string;
  order_sequence: number;
  planned_amount_kg: number;
  actual_amount_kg?: number;
  delivered_at?: string;
}

export interface DeliveryChecklist {
  id: string;
  stop_id: string;
  has_cocho: boolean;
  had_salt_in_cocho: boolean | null;
  reservoir_bags_before: number;
  reservoir_bags_added: number;
  cocho_bags_added: number;
  notes?: string;
  checked_at: string;
  checked_by: string;
}

export interface ConfinementData {
  id: string;
  farm_id: string;
  retiro_id: string;
  year: number;
  month: number;
  num_animals: number;
  avg_entry_weight_kg?: number;
  avg_entry_weight_arroba?: number;
  entry_price_arroba?: number;
  acquisition_cost?: number;
  avg_consumption_days?: number;
  exit_weight_kg?: number;
  exit_weight_arroba?: number;
  carcass_weight_kg?: number;
  carcass_weight?: number;
  carcass_yield_percentage?: number;
  carcass_yield_pct?: number;
  gmd?: number;
  gdc?: number;
  ms_consumption_percentage?: number;
  ms_consumption_pct?: number;
  feed_conversion?: number;
  feed_efficiency?: number;
  nutrition_cost?: number;
  operational_cost?: number;
  daily_cost?: number;
  total_avg_cost?: number;
  avg_sale_price_arroba?: number;
  avg_sale_price_head?: number;
  cost_arroba_produced?: number;
  profit?: number;
  created_at?: string;
  updated_at?: string;
}

export interface ReplacementData {
  id: string;
  farm_id: string;
  retiro_id: string;
  year: number;
  month: number;
  num_animals: number;
  avg_price_arroba?: number;
  avg_weight_kg?: number;
  price_per_kg?: number;
  freight_cost?: number;
  commission_cost?: number;
  created_at?: string;
  updated_at?: string;
}

// Transferencia de Lotes entre Pastos

/** O que o servidor fez no destino ao aplicar a transferência. */
export type TransferenciaDestinoAcao = 'somado' | 'criado' | 'movido';

export interface TransferenciaDestino {
  pasture_destino_id: string;
  pasture_destino_nome: string;
  quantidade: number;
  /**
   * Nome do lote no destino. Só vale quando o pasto de destino está vazio;
   * se vier vazio, o servidor usa o nome do lote de origem.
   */
  nome_lote?: string;
  /** Preenchidos pelo servidor em `transferencias.destinos` (registros antigos não têm). */
  lote_destino_id?: string | null;
  lote_destino_nome?: string | null;
  acao?: TransferenciaDestinoAcao | null;
  /** Só no app (não vai para o RPC): o pasto estava sem lote ativo quando foi escolhido. */
  pasto_vazio?: boolean;
  /** Só no app (não vai para o RPC): nome do lote que já está no pasto de destino. */
  lote_atual_nome?: string | null;
}

export interface Transferencia {
  id: string;
  pasture_origem_id: string;
  retiro_origem_nome?: string;
  pasture_origem_nome?: string;
  farm_id: string;
  tipo: 'total' | 'parcial';
  quantidade_total: number;
  destinos: TransferenciaDestino[];
  usuario_id: string;
  usuario_nome: string;
  status:
    | 'pendente'
    | 'concluida'
    | 'falha'
    | 'aguardando_aprovacao'
    | 'parcialmente_aprovada'
    | 'aprovada'
    | 'rejeitada';
  erro_mensagem?: string;
  retiro_destino_id?: string;
  retiro_destino_nome?: string;
  /** Lote escolhido na origem (enviado como `p_lote_origem_id`). */
  lote_origem_id?: string | null;
  /** Nome do lote de origem no momento da transferência (registros antigos não têm). */
  lote_origem_nome?: string | null;
  /** O lote de origem foi arquivado porque ficou zerado. */
  lote_origem_arquivado?: boolean | null;
  created_at: string;
  synced_at?: string;
  /** Preenchido quando um admin desfaz a transferência (reverte lotes) */
  reverted_at?: string | null;
}

export interface TransferenciaAprovacao {
  id: string;
  transferencia_id: string;
  retiro_destino_id: string;
  capataz_id: string;
  status: 'pendente' | 'aprovada' | 'rejeitada';
  resposta_motivo?: string;
  respondido_em?: string;
  respondido_por?: string;
  created_at: string;
  
  // Joins
  transferencia?: Transferencia;
  retiro_destino?: {
    name: string;
  };
}

export interface SyncQueueItem {
  id: string;
  tipo: 'transferencia';
  payload: Transferencia;
  tentativas: number;
  max_tentativas: number;
  proximo_retry_em?: string;
  syncError?: string;
  created_at: string;
  updated_at: string;
}

// Mortes (baixas de animais)

export type DeathCause = 'doenca' | 'acidente' | 'predador' | 'desnutricao' | 'velhice' | 'outros';

export const DEATH_CAUSE_LABELS: Record<DeathCause, string> = {
  doenca: 'Doença',
  acidente: 'Acidente',
  predador: 'Predador',
  desnutricao: 'Desnutrição',
  velhice: 'Velhice',
  outros: 'Outros',
};

export interface DeathRecord {
  id: string;
  farm_id: string;
  lot_id: string;
  quantity: number;
  death_date: string;
  cause: DeathCause;
  cause_details?: string | null;
  notes?: string | null;
  registered_by: string;
  registered_by_name: string;
  created_at: string;
  synced_at?: string | null;
  breed_id?: string | null;
  sex?: 'macho' | 'femea' | null;
  // Join fields
  lots?: {
    name: string;
    pasture_id: string;
  } | null;
}

export interface DeathInput {
  lot_id: string;
  quantity: number;
  death_date: string;
  cause: DeathCause;
  cause_details?: string;
  notes?: string;
  breed_id?: string;
  sex?: 'macho' | 'femea';
  /**
   * Chave de idempotência do registro (gerada uma vez ao abrir o formulário).
   * Reaproveitada em toda nova tentativa — online, fila offline e sync — para
   * a RPC `registrar_morte` nunca debitar os animais duas vezes.
   */
  idempotency_key?: string;
}

export interface PastureBloqueio {
  pasture_id: string;
  usuario_id: string;
  usuario_nome: string;
  bloqueado_em: string;
  expira_em: string;
}

export interface PastureDisponivel {
  id: string;
  nome: string;
  capacidade: number | null;
  localizacao: Record<string, unknown> | null;
  lote_id: string | null;
  lote_quantidade: number | null;
  lote_tipo_animal: string | null;
  /** Nome do lote ativo (coluna nova; caches antigos podem não ter). */
  lote_nome?: string | null;
  bloqueado_por: string | null;
  bloqueado_nome: string | null;
  bloqueio_expira: string | null;
  retiro_nome: string | null;
  retiro_id: string | null;
  farm_id: string | null;
}

// Nascimentos (registro de nascimentos)
export interface BirthDetail {
  id: string;
  birth_id: string;
  breed_id: string;
  sex: 'macho' | 'femea';
  quantity: number;
  created_at?: string;
}

export interface BirthDetailInput {
  breed_id: string;
  sex: 'macho' | 'femea';
  quantity: number;
}

export interface BirthRecord {
  id: string;
  farm_id: string;
  /** Pasto onde ocorreu o nascimento */
  pasture_id: string | null;
  /** Lote ativo do pasto que recebeu os bezerros (ou o criado pela RPC se o pasto estava vazio) */
  lot_id: string | null;
  birth_date: string;
  quantity: number;
  details?: BirthDetail[];
  notes?: string | null;
  registered_by: string;
  registered_by_name: string;
  created_at: string;
  synced_at?: string | null;
}

export interface BirthInput {
  /** ID do pasto onde ocorreu o nascimento (obrigatório) */
  pasture_id: string;
  birth_date: string;
  details: BirthDetailInput[];
  notes?: string;
  /**
   * Chave de idempotência do registro (gerada uma vez ao abrir o formulário).
   * Reaproveitada em toda nova tentativa — online, fila offline e sync — para
   * a RPC `registrar_nascimento` nunca somar os bezerros duas vezes.
   */
  idempotency_key?: string;
}

/** Resposta das RPCs de nascimento (`registrar_nascimento`, `reverter_nascimento`). */
export interface RespostaRpcNascimento {
  success: boolean;
  /** NASCIMENTO_REGISTRADO, IDEMPOTENT, NASCIMENTO_REVERTIDO, QUANTIDADE_INSUFICIENTE, LOTE_ARQUIVADO, DADOS_INVALIDOS… */
  code: string;
  message: string;
  birth_id?: string;
  lot_id?: string;
}

/** Resposta da RPC `registrar_morte`. */
export interface RespostaRpcMorte {
  success: boolean;
  /** MORTE_REGISTRADA, IDEMPOTENT, LOT_NOT_FOUND… (ou MORTE_ENFILEIRADA, gerado no app) */
  code: string;
  message: string;
  id?: string;
}

export interface BirthMonthSummary {
  month: string;
  year: number;
  monthLabel: string;
  total: number;
  records: BirthRecord[];
}
