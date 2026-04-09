import type { Retiro, Farm } from '../types';

export interface RouteStop {
  pasture_id: string;
  pasture_name: string;
  lot_id: string;
  lot_name: string;
  animal_count: number;
  planned_amount_kg: number;
  bags_needed: number;
  order_sequence: number;
}

export interface TruckRoute {
  trip_number: number;
  total_weight_kg: number;
  total_bags: number;
  stops: RouteStop[];
}

export interface DeliveryPlan {
  retiro_id: string;
  retiro_name: string;
  total_weight_kg: number;
  total_bags: number;
  routes: TruckRoute[];
}

/**
 * Calcula a rota de distribuição baseada no peso do caminhão
 * Agrupa pastos por retiro e divide em viagens conforme capacidade
 */
export function calculateDeliveryRoutes(
  lots: any[],
  retiros: Retiro[],
  _pastures: any[],
  farm: Farm
): DeliveryPlan[] {
  const bagWeight = farm.bag_weight_kg || 30;
  const truckCapacity = farm.vehicle_capacity_kg || 1000;
  
  const plans: DeliveryPlan[] = [];

  retiros.forEach(retiro => {
    // Filtra lotes do retiro
    const retiroLots = lots.filter(l => l.pastures?.retiro_id === retiro.id);
    
    if (retiroLots.length === 0) return;

    // Calcula necessidade de cada lote
    const stops: RouteStop[] = retiroLots.map(lot => {
      const consumption = lot.supplements?.consumption_g_day || 0;
      const weeklyKg = (lot.animal_count * consumption * 7) / 1000;
      const bags = Math.ceil(weeklyKg / bagWeight);

      return {
        pasture_id: lot.pastures?.id || '',
        pasture_name: lot.pastures?.name || 'Sem pasto',
        lot_id: lot.id,
        lot_name: lot.name,
        animal_count: lot.animal_count,
        planned_amount_kg: weeklyKg,
        bags_needed: bags,
        order_sequence: 0
      };
    });

    // Ordena por quantidade (maior primeiro para otimizar carga)
    stops.sort((a, b) => b.planned_amount_kg - a.planned_amount_kg);

    // Divide em viagens baseado na capacidade do caminhão
    const routes: TruckRoute[] = [];
    let currentRoute: TruckRoute = {
      trip_number: 1,
      total_weight_kg: 0,
      total_bags: 0,
      stops: []
    };

    stops.forEach((stop) => {
      // Se adicionar este stop ultrapassar a capacidade, inicia nova viagem
      if (currentRoute.total_weight_kg + stop.planned_amount_kg > truckCapacity && currentRoute.stops.length > 0) {
        routes.push(currentRoute);
        currentRoute = {
          trip_number: routes.length + 1,
          total_weight_kg: 0,
          total_bags: 0,
          stops: []
        };
      }

      stop.order_sequence = currentRoute.stops.length + 1;
      currentRoute.stops.push(stop);
      currentRoute.total_weight_kg += stop.planned_amount_kg;
      currentRoute.total_bags += stop.bags_needed;
    });

    // Adiciona última viagem se houver stops
    if (currentRoute.stops.length > 0) {
      routes.push(currentRoute);
    }

    const totalWeight = stops.reduce((sum, s) => sum + s.planned_amount_kg, 0);
    const totalBags = stops.reduce((sum, s) => sum + s.bags_needed, 0);

    plans.push({
      retiro_id: retiro.id,
      retiro_name: retiro.name,
      total_weight_kg: totalWeight,
      total_bags: totalBags,
      routes
    });
  });

  return plans;
}
