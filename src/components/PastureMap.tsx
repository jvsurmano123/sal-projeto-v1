import React, { useEffect } from 'react';
import { MapContainer, TileLayer, GeoJSON, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Type workarounds for react-leaflet version issues
const MapContainerAny = MapContainer as any;
const TileLayerAny = TileLayer as any;
const GeoJSONAny = GeoJSON as any;

// Fix for default markers
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41]
});
L.Marker.prototype.options.icon = DefaultIcon;

interface PastureMapProps {
  geojsonData: any;
  pendingGeoJSON?: any;
  onFeatureSelect?: (feature: any) => void;
  selectedFeatureId?: string;
}

const RecenterMap: React.FC<{ geojson: any }> = ({ geojson }) => {
  const map = useMap();
  useEffect(() => {
    if (geojson && geojson.features && geojson.features.length > 0) {
      try {
        const validFeatures = geojson.features.filter((f: any) => f && f.geometry);
        if (validFeatures.length === 0) return;

        const layer = L.geoJSON({ ...geojson, features: validFeatures });
        if (layer) {
          const bounds = layer.getBounds();
          if (bounds && bounds.isValid()) {
            map.fitBounds(bounds, { padding: [30, 30] });
          }
        }
      } catch (e) {
        console.error("Erro ao centralizar mapa no KML:", e);
      }
    }
  }, [geojson, map]);
  return null;
};

class MapErrorBoundary extends React.Component<{children: any}, {hasError: boolean}> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError(_error: any) {
    return { hasError: true };
  }
  componentDidCatch(error: any, errorInfo: any) {
    console.error("Map GeoJSON Error:", error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

const PastureMap: React.FC<PastureMapProps> = ({ 
  geojsonData, 
  pendingGeoJSON, 
  onFeatureSelect,
  selectedFeatureId 
}) => {
  const onEachFeature = (feature: any, layer: any) => {
    const isSelected = selectedFeatureId && feature.id === selectedFeatureId;
    
    layer.on({
      click: () => {
        if (onFeatureSelect) onFeatureSelect(feature);
      },
      mouseover: (e: any) => {
        const layer = e.target;
        layer.setStyle({
          fillOpacity: 0.7,
          weight: 3,
          color: 'var(--primary-neon)'
        });
      },
      mouseout: (e: any) => {
        const layer = e.target;
        layer.setStyle({
          fillOpacity: isSelected ? 0.8 : 0.3,
          weight: isSelected ? 4 : 2,
          color: isSelected ? 'var(--primary-neon)' : 'var(--primary-dark)'
        });
      }
    });

    if (feature.properties && feature.properties.name) {
      layer.bindTooltip(feature.properties.name, { permanent: false, direction: 'center' });
    }
    
    if (isSelected) {
      layer.setStyle({
        fillOpacity: 0.8,
        weight: 4,
        color: 'var(--primary-neon)',
        fillColor: 'var(--primary-neon)'
      });
    }
  };

  // Validate and filter geojsonData
  const validGeojsonData = geojsonData && geojsonData.features 
    ? {
        ...geojsonData,
        features: geojsonData.features.filter((f: any) => {
          if (!f || !f.geometry) return false;
          const type = f.geometry.type;
          return type === 'Polygon' || type === 'MultiPolygon';
        })
      }
    : null;

  // Validate and filter pendingGeoJSON
  const validPendingGeoJSON = pendingGeoJSON && pendingGeoJSON.features
    ? {
        ...pendingGeoJSON,
        features: pendingGeoJSON.features.filter((f: any) => {
          if (!f || !f.geometry) return false;
          const type = f.geometry.type;
          return type === 'Polygon' || type === 'MultiPolygon';
        })
      }
    : null;

  const hasValidData = validGeojsonData && validGeojsonData.features.length > 0;
  const hasPendingData = validPendingGeoJSON && validPendingGeoJSON.features.length > 0;

  return (
    <div className="map-container" style={{ height: '100%', minHeight: '500px', position: 'relative' }}>
      <MapContainerAny 
        center={[-15.7801, -47.9292] as any} 
        zoom={4} 
        scrollWheelZoom={true} 
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayerAny
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        
        {hasValidData && (
          <MapErrorBoundary>
            <GeoJSONAny 
              key={`existing-${validGeojsonData.features.length}-${Date.now()}`}
              data={validGeojsonData} 
              onEachFeature={onEachFeature}
              style={{
                fillColor: 'var(--primary-neon)',
                weight: 2,
                opacity: 1,
                color: 'var(--primary-dark)',
                fillOpacity: 0.3
              }}
            />
          </MapErrorBoundary>
        )}
        
        {hasPendingData && (
          <MapErrorBoundary>
            <GeoJSONAny 
              key={`pending-${validPendingGeoJSON.features.length}-${Date.now()}`}
              data={validPendingGeoJSON} 
              onEachFeature={onEachFeature}
              style={{
                fillColor: 'var(--accent-brown)',
                weight: 2,
                opacity: 1,
                dashArray: '5, 5',
                color: 'var(--primary-neon)',
                fillOpacity: 0.4
              }}
            />
          </MapErrorBoundary>
        )}
        
        <RecenterMap geojson={hasPendingData ? validPendingGeoJSON : validGeojsonData} />
      </MapContainerAny>
      
      {!hasValidData && !hasPendingData && (
        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          background: 'rgba(255,255,255,0.95)',
          padding: '24px 32px',
          borderRadius: '16px',
          boxShadow: '0 4px 16px rgba(0,0,0,0.1)',
          textAlign: 'center',
          zIndex: 1000,
          pointerEvents: 'none'
        }}>
          <p style={{ 
            fontSize: '0.9rem', 
            color: 'var(--support-green-light)', 
            fontWeight: 600,
            margin: 0 
          }}>
            Nenhum pasto mapeado ainda
          </p>
          <p style={{ 
            fontSize: '0.8rem', 
            color: '#999', 
            margin: '8px 0 0 0' 
          }}>
            Importe um arquivo KML para visualizar os pastos no mapa
          </p>
        </div>
      )}
    </div>
  );
};

export default PastureMap;