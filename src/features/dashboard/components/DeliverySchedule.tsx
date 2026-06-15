import React, { useState, useEffect } from 'react';
import { Truck, FileText, Download, MapPin, ChevronRight } from 'lucide-react';
import type { Profile, Farm, Retiro } from '@/types';
import { calculateDeliveryRoutes, type DeliveryPlan, type TruckRoute } from '@/utils/routeCalculator';
import { generateDeliveryPDF } from '@/utils/pdfGenerator';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';

interface DeliveryScheduleProps {
  profile: Profile | null;
  farm: Farm | null;
  retiros: Retiro[];
  lots: any[];
  pastures: any[];
}

/**
 * DeliverySchedule — Escala de distribuição migrada de src/components/.
 *
 * Todos os inline styles convertidos para classes Tailwind.
 * Input e Button shadcn substituem input-field e btn-primary.
 * Zero CSS classes custom — tudo Tailwind.
 */
const DeliverySchedule: React.FC<DeliveryScheduleProps> = ({
  profile,
  farm,
  retiros,
  lots,
  pastures,
}) => {
  const [deliveryPlans, setDeliveryPlans] = useState<DeliveryPlan[]>([]);
  const [selectedPlan, setSelectedPlan] = useState<DeliveryPlan | null>(null);
  const [scheduleDate, setScheduleDate] = useState<string>(
    new Date().toISOString().split('T')[0],
  );
  const [responsibleName, setResponsibleName] = useState<string>(
    profile?.full_name || '',
  );

  useEffect(() => {
    if (farm && retiros.length > 0 && lots.length > 0) {
      const plans = calculateDeliveryRoutes(lots, retiros, pastures, farm);
      setDeliveryPlans(plans);
    }
  }, [farm, retiros, lots, pastures]);

  useEffect(() => {
    if (profile?.full_name) {
      setResponsibleName(profile.full_name);
    }
  }, [profile]);

  const handleGeneratePDF = (route: TruckRoute, retiroName: string) => {
    if (!farm) return;

    generateDeliveryPDF({
      farmName: farm.name || 'Fazenda',
      retiroName,
      scheduleDate: new Date(scheduleDate).toLocaleDateString('pt-BR'),
      responsibleName,
      truckCapacity: farm.vehicle_capacity_kg,
      route,
    });
  };

  const handleGenerateAllPDFs = (plan: DeliveryPlan) => {
    if (!farm) return;

    plan.routes.forEach((route) => {
      generateDeliveryPDF({
        farmName: farm.name || 'Fazenda',
        retiroName: plan.retiro_name,
        scheduleDate: new Date(scheduleDate).toLocaleDateString('pt-BR'),
        responsibleName,
        truckCapacity: farm.vehicle_capacity_kg,
        route,
      });
    });
  };

  return (
    <div className="flex flex-col gap-6">
      {/* ─── Configuração da Escala ──────────────────────────────────────── */}
      <Card className="rounded-none border border-border bg-card p-6">
        <div className="mb-5">
          <h3 className="text-[0.7rem] font-extrabold uppercase tracking-widest text-signal">
            CONFIGURAÇÃO DA ESCALA
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label
              htmlFor="schedule-date"
              className="text-sm text-foreground font-semibold mb-1.5 block"
            >
              Data da Distribuição
            </Label>
            <Input
              id="schedule-date"
              type="date"
              value={scheduleDate}
              onChange={(e) => setScheduleDate(e.target.value)}
              className="text-sm"
            />
          </div>

          <div>
            <Label
              htmlFor="responsible-name"
              className="text-sm text-foreground font-semibold mb-1.5 block"
            >
              Responsável pela Distribuição
            </Label>
            <Input
              id="responsible-name"
              type="text"
              value={responsibleName}
              onChange={(e) => setResponsibleName(e.target.value)}
              placeholder="Nome do responsável"
              className="text-sm"
            />
          </div>
        </div>
      </Card>

      {/* ─── Lista de Planos por Retiro ──────────────────────────────────── */}
      <Card className="rounded-none border border-border bg-card p-0 overflow-hidden">
        {/* Header da seção */}
        <div className="px-7 py-5 border-b border-border flex justify-between items-center bg-card">
          <div>
            <h3 className="text-[0.7rem] font-extrabold uppercase tracking-widest text-signal">
              ESCALA DE DISTRIBUIÇÃO
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              {deliveryPlans.length} retiros com distribuição programada
            </p>
          </div>
        </div>

        <div className="p-6">
          {deliveryPlans.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Truck size={48} className="mx-auto mb-4 opacity-30" />
              <p className="text-sm">
                Nenhum lote com suplemento configurado para distribuição.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {deliveryPlans.map((plan) => {
                const isSelected = selectedPlan?.retiro_id === plan.retiro_id;

                return (
                  <div
                    key={plan.retiro_id}
                    className="border border-border rounded-none overflow-hidden bg-card"
                  >
                    {/* ─── Cabeçalho do Retiro ─────────────────────────────── */}
                    <div
                      className={`px-6 py-5 flex justify-between items-center cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-card text-primary-foreground'
                          : 'bg-secondary text-foreground'
                      }`}
                      onClick={() =>
                        setSelectedPlan(isSelected ? null : plan)
                      }
                    >
                      <div className="flex items-center gap-4">
                        <div
                          className={`flex items-center justify-center w-12 h-12 rounded-none ${
                            isSelected
                              ? 'bg-background/10'
                              : 'bg-card'
                          }`}
                        >
                          <MapPin
                            size={24}
                            className={isSelected ? 'text-signal' : 'text-foreground'}
                          />
                        </div>
                        <div>
                          <h4 className="text-lg font-extrabold mb-1">
                            {plan.retiro_name}
                          </h4>
                          <p className="text-xs opacity-70">
                            {plan.routes.length}{' '}
                            {plan.routes.length === 1 ? 'viagem' : 'viagens'} •{' '}
                            {plan.routes.reduce((sum, r) => sum + r.stops.length, 0)}{' '}
                            paradas
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-6">
                        <div className="text-right">
                          <p className="text-[0.7rem] font-extrabold opacity-60 uppercase mb-0.5">
                            Carga Total
                          </p>
                          <p className="text-xl font-black">
                            {plan.total_weight_kg.toFixed(0)}{' '}
                            <small className="text-xs opacity-70">kg</small>
                          </p>
                          <p className="text-xs opacity-70">
                            {plan.total_bags} sacos
                          </p>
                        </div>

                        <Button
                          size="sm"
                          className="gap-1.5"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleGenerateAllPDFs(plan);
                          }}
                        >
                          <Download size={16} />
                          Gerar PDFs
                        </Button>

                        <ChevronRight
                          size={24}
                          className={`transition-transform duration-200 ${
                            isSelected ? 'rotate-90' : 'rotate-0'
                          }`}
                        />
                      </div>
                    </div>

                    {/* ─── Detalhes das Viagens ────────────────────────────── */}
                    {isSelected && (
                      <div className="p-6 bg-card">
                        {plan.routes.map((route, routeIndex) => (
                          <div
                            key={routeIndex}
                            className={`p-5 bg-secondary rounded-none border border-border ${
                              routeIndex < plan.routes.length - 1 ? 'mb-6' : ''
                            }`}
                          >
                            {/* Cabeçalho da Viagem */}
                            <div className="flex justify-between items-center mb-4">
                              <div className="flex items-center gap-3">
                                <div className="flex items-center justify-center w-10 h-10 rounded-none bg-card text-primary-foreground font-black text-lg">
                                  {route.trip_number}
                                </div>
                                <div>
                                  <h5 className="text-sm font-extrabold text-foreground mb-0.5">
                                    Viagem {route.trip_number}
                                  </h5>
                                  <p className="text-xs text-signal">
                                    {route.total_weight_kg.toFixed(0)} kg •{' '}
                                    {route.total_bags} sacos •{' '}
                                    {route.stops.length} paradas
                                  </p>
                                </div>
                              </div>

                              <Button
                                size="xs"
                                className="gap-1.5"
                                onClick={() =>
                                  handleGeneratePDF(route, plan.retiro_name)
                                }
                              >
                                <FileText size={14} />
                                Gerar PDF
                              </Button>
                            </div>

                            {/* Lista de Paradas */}
                            <div className="flex flex-col gap-2.5">
                              {route.stops.map((stop, stopIndex) => (
                                <div
                                  key={stopIndex}
                                  className="px-4 py-3.5 bg-card rounded-none border border-border flex justify-between items-center"
                                >
                                  <div className="flex items-center gap-3">
                                    <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-secondary font-extrabold text-sm text-foreground">
                                      {stop.order_sequence}
                                    </div>
                                    <div>
                                      <p className="text-sm font-bold text-foreground mb-0.5">
                                        {stop.pasture_name}
                                      </p>
                                      <p className="text-xs text-muted-foreground">
                                        Lote: {stop.lot_name} • {stop.animal_count}{' '}
                                        cabeças
                                      </p>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-4">
                                    <div className="text-right">
                                      <p className="text-[0.7rem] text-muted-foreground mb-0.5">
                                        Quantidade
                                      </p>
                                      <p className="text-sm font-extrabold text-foreground">
                                        {stop.planned_amount_kg.toFixed(0)} kg
                                      </p>
                                    </div>
                                    <div className="px-3 py-1.5 bg-secondary rounded-lg">
                                      <p className="text-sm font-extrabold text-foreground">
                                        {stop.bags_needed}{' '}
                                        <small className="text-xs opacity-60">
                                          sacos
                                        </small>
                                      </p>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
};

export default DeliverySchedule;
