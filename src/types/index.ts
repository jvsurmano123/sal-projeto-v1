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
  role: 'admin' | 'foreman' | 'cowboy' | 'supplementer';
  full_name: string;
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
}
