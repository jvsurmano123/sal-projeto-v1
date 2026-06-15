export interface Farm {
  id: string;
  name: string;
  owner_id: string;
  bag_weight_kg: number;
  vehicle_capacity_kg: number;
  created_at: string;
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
  grass_growth_profile?: string;
  trough_area_m2?: number;
  water_source_type?: string;
  infestation_level?: number;
  weed_profile?: string;
  fence_type?: string;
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
  created_at?: string;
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

// Transferencia de Lotes entre Pastos

export interface TransferenciaDestino {
  pasture_destino_id: string;
  pasture_destino_nome: string;
  quantidade: number;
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
  created_at: string;
  updated_at: string;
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
  bloqueado_por: string | null;
  bloqueado_nome: string | null;
  bloqueio_expira: string | null;
  retiro_nome: string | null;
  retiro_id: string | null;
  farm_id: string | null;
}
