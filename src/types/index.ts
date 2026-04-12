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
  role: 'admin' | 'controller' | 'foreman' | 'cowboy' | 'supplementer';
  full_name: string;
  theme_preference?: 'light' | 'dark' | 'auto';
  created_at: string;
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
}

export interface Supplement {
  id: string;
  farm_id: string;
  name: string;
  consumption_g_day: number;
}

export interface Lot {
  id: string;
  farm_id: string;
  name: string;
  pasture_id: string | null;
  supplement_id: string | null;
  animal_count: number;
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
