import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, GeoJSON, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Map as MapIcon } from 'lucide-react';

// Type workarounds for react-leaflet version issues
const MapContainerAny = MapContainer as any;
const TileLayerAny = TileLayer as any;
const GeoJSONAny = GeoJSON as any;

// Fix for default markers
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

const DefaultIcon = L.icon({
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});
L.Marker.prototype.options.icon = DefaultIcon;

interface PastureMapProps {
  geojsonData: any;
  pendingGeoJSON?: any;
  onFeatureSelect?: (feature: any) => void;
  selectedFeatureId?: string;
  title?: string;
  showBadge?: boolean;
}

const RecenterMap: React.FC<{ geojson: any }> = ({ geojson }) => {
  const map = useMap();
  useEffect(() => {
    if (geojson && geojson.features && geojson.features.length > 0) {
      try {
        const layer = L.geoJSON(geojson);
        if (layer) {
          const bounds = layer.getBounds();
          if (bounds && bounds.isValid()) {
            map.fitBounds(bounds, { padding: [30, 30] });
          }
        }
      } catch (e) {
        console.error('Erro ao centralizar mapa no KML:', e);
      }
    }
  }, [geojson, map]);
  return null;
};

class MapErrorBoundary extends React.Component<
  { children: any },
  { hasError: boolean }
> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError(_error: any) {
    return { hasError: true };
  }
  componentDidCatch(error: any, errorInfo: any) {
    console.error('Map GeoJSON Error:', error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

export const PastureMap: React.FC<PastureMapProps> = ({
  geojsonData,
  pendingGeoJSON,
  onFeatureSelect,
  selectedFeatureId,
  title = 'Mapa de Pastos',
  showBadge = false,
}) => {
  const [clickedFeature, setClickedFeature] = useState<any>(null);

  const onEachFeature = (feature: any, layer: any) => {
    const isSelected = selectedFeatureId && feature.id === selectedFeatureId;

    layer.on({
      click: () => {
        if (onFeatureSelect) {
          onFeatureSelect(feature);
        }
        setClickedFeature(feature);
      },
      mouseover: (e: any) => {
        const l = e.target;
        l.setStyle({
          fillOpacity: 0.7,
          weight: 3,
          color: 'var(--primary-neon)',
        });
      },
      mouseout: (e: any) => {
        const l = e.target;
        l.setStyle({
          fillOpacity: isSelected ? 0.8 : 0.3,
          weight: isSelected ? 4 : 2,
          color: isSelected ? 'var(--primary-neon)' : 'var(--primary-dark)',
        });
      },
    });

    if (feature.properties && feature.properties.name) {
      layer.bindTooltip(feature.properties.name, {
        permanent: false,
        direction: 'center',
      });
    }

    if (isSelected) {
      layer.setStyle({
        fillOpacity: 0.8,
        weight: 4,
        color: 'var(--primary-neon)',
        fillColor: 'var(--primary-neon)',
      });
    }
  };

  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-3">
        <div className="flex justify-between items-center">
          <CardTitle className="text-lg flex items-center gap-2">
            <MapIcon size={18} className="text-[#c9e265]" />
            {title}
          </CardTitle>
          {showBadge && <Badge variant="secondary">interativo</Badge>}
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="h-[500px] w-full relative">
          <MapContainerAny
            center={[-15.7801, -47.9292] as any}
            zoom={4}
            scrollWheelZoom={true}
            zoomControl={true}
            className="h-full w-full absolute inset-0"
            whenCreated={(mapInstance: any) => {
              setTimeout(() => {
                mapInstance.invalidateSize();
              }, 100);
            }}
          >
            <TileLayerAny
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              maxZoom={19}
              minZoom={3}
            />
            {geojsonData &&
              geojsonData.features &&
              geojsonData.features.length > 0 && (
                <MapErrorBoundary>
                  <GeoJSONAny
                    key={`existing-${geojsonData.features.length}`}
                    data={geojsonData}
                    onEachFeature={onEachFeature}
                    style={{
                      fillColor: 'var(--primary-neon)',
                      weight: 2,
                      opacity: 1,
                      color: 'var(--primary-dark)',
                      fillOpacity: 0.3,
                    }}
                  />
                </MapErrorBoundary>
              )}
            {pendingGeoJSON &&
              pendingGeoJSON.features &&
              pendingGeoJSON.features.length > 0 && (
                <MapErrorBoundary>
                  <GeoJSONAny
                    key={`pending-${pendingGeoJSON.features.length}`}
                    data={pendingGeoJSON}
                    onEachFeature={onEachFeature}
                    style={{
                      fillColor: 'var(--accent-brown)',
                      weight: 2,
                      opacity: 1,
                      dashArray: '5, 5',
                      color: 'var(--primary-neon)',
                      fillOpacity: 0.4,
                    }}
                  />
                </MapErrorBoundary>
              )}
            <RecenterMap
              geojson={
                pendingGeoJSON &&
                pendingGeoJSON.features &&
                pendingGeoJSON.features.length > 0
                  ? pendingGeoJSON
                  : geojsonData
              }
            />
          </MapContainerAny>
        </div>
      </CardContent>

      {/* Dialog para detalhes do pasto clicado */}
      <Dialog open={!!clickedFeature} onOpenChange={() => setClickedFeature(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {clickedFeature?.properties?.name || 'Detalhes do Pasto'}
            </DialogTitle>
          </DialogHeader>
          {clickedFeature && (
            <div className="space-y-2 text-sm">
              <p className="text-muted-foreground">
                Polígono selecionado no mapa.
              </p>
              {clickedFeature.properties?.name && (
                <p>
                  <strong>Nome:</strong> {clickedFeature.properties.name}
                </p>
              )}
              {clickedFeature.geometry?.type && (
                <p>
                  <strong>Tipo:</strong> {clickedFeature.geometry.type}
                </p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
};

export default PastureMap;
