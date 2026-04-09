import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import type { Retiro, Pasture, Profile, Lot, Reservoir, Supplement } from '../types';
import PastureMap from '../components/PastureMap';
import toGeoJSON from 'togeojson';
import { Plus, Upload, MapPin, Pencil, Trash2, Check, X, Layers, Droplet, Map as MapIcon } from 'lucide-react';

interface PasturesProps {
  profile: Profile | null;
}

interface PrefixGroup {
  prefix: string;
  pastures: any[];
  assignedRetiroId: string;
  newRetiroName: string;
}

const Pastures: React.FC<PasturesProps> = ({ profile }) => {
  const [retiros, setRetiros] = useState<Retiro[]>([]);
  const [pastures, setPastures] = useState<Pasture[]>([]);
  const [lots, setLots] = useState<Lot[]>([]);
  const [supplements, setSupplements] = useState<Supplement[]>([]);
  const [reservoirs, setReservoirs] = useState<Reservoir[]>([]);
  const [selectedRetiro, setSelectedRetiro] = useState<string>('');
  
  const [newRetiroName, setNewRetiroName] = useState('');
  const [editingRetiroId, setEditingRetiroId] = useState<string | null>(null);
  const [editingRetiroName, setEditingRetiroName] = useState('');

  const [pendingPastures, setPendingPastures] = useState<any[]>([]);
  const [selectedPendingId, setSelectedPendingId] = useState<string | null>(null);
  const [editingPasture, setEditingPasture] = useState<Pasture | null>(null);
  const [editingLotId, setEditingLotId] = useState<string>('');
  const [newReservoirName, setNewReservoirName] = useState('');
  const [newReservoirCapacity, setNewReservoirCapacity] = useState<string>('500');

  const [isCreatingLot, setIsCreatingLot] = useState(false);
  const [newLotName, setNewLotName] = useState('');
  const [newLotCount, setNewLotCount] = useState('');
  const [newLotSupplementId, setNewLotSupplementId] = useState('');
  const [loading, setLoading] = useState(false);

  const [prefixGroups, setPrefixGroups] = useState<PrefixGroup[]>([]);
  const [showPrefixModal, setShowPrefixModal] = useState(false);

  useEffect(() => {
    if (profile?.farm_id) {
      fetchData();
    }
  }, [profile]);

  const fetchData = async () => {
    if (!profile?.farm_id) return;

    const { data: rd } = await supabase.from('retiros').select('*').eq('farm_id', profile.farm_id).order('name');
    const { data: pd } = await supabase.from('pastures').select('*, retiros!inner(*)').eq('retiros.farm_id', profile.farm_id).order('name');
    const { data: ld } = await supabase.from('lots').select('*').eq('farm_id', profile.farm_id).order('name');
    const { data: sd } = await supabase.from('supplements').select('*').eq('farm_id', profile.farm_id);
    const { data: resD } = await supabase.from('reservoirs').select('id, pasture_id, name, capacity_kg');
    
    if (rd) setRetiros(rd);
    if (pd) setPastures(pd);
    if (ld) setLots(ld);
    if (sd) setSupplements(sd);
    if (resD) setReservoirs(resD);
  };

  const handleCreateRetiro = async () => {
    if (!newRetiroName || !profile?.farm_id) return;
    
    const { data, error } = await supabase.from('retiros').insert({
      name: newRetiroName,
      farm_id: profile.farm_id
    }).select().single();

    if (error) {
      alert('Erro ao criar retiro: ' + error.message);
      return;
    }

    if (data) {
      setRetiros([...retiros, data].sort((a,b) => a.name.localeCompare(b.name)));
      setNewRetiroName('');
    }
  };

  const handleUpdateRetiro = async (id: string) => {
    if (!editingRetiroName) return;
    const { error } = await supabase.from('retiros').update({ name: editingRetiroName }).eq('id', id);
    if (error) {
      alert('Erro ao atualizar: ' + error.message);
    } else {
      setRetiros(prev => prev.map(r => r.id === id ? { ...r, name: editingRetiroName } : r).sort((a,b) => a.name.localeCompare(b.name)));
      setEditingRetiroId(null);
    }
  };

  const handleDeleteRetiro = async (id: string) => {
    if (!confirm('Deseja realmente excluir este retiro (se houver pastos nele, a operação pode falhar ou apagar em cascata)?')) return;
    const { error } = await supabase.from('retiros').delete().eq('id', id);
    if (error) {
      alert('Erro ao excluir (Pode haver pastos ligados a este retiro): ' + error.message);
    } else {
      setRetiros(prev => prev.filter(r => r.id !== id));
      if (selectedRetiro === id) setSelectedRetiro('');
      fetchData();
    }
  };

  const sanitizeCoordinates = (coords: any): any => {
    if (!Array.isArray(coords)) return null;

    if (coords.length >= 2 && typeof coords[0] === 'number' && typeof coords[1] === 'number') {
      if (!isNaN(coords[0]) && !isNaN(coords[1])) {
        return [coords[0], coords[1]];
      }
      return null;
    }

    const sanitized = coords
      .map((child: any) => sanitizeCoordinates(child))
      .filter((child: any) => child !== null && (!Array.isArray(child) || child.length > 0));

    return sanitized.length > 0 ? sanitized : null;
  };

  const handleKmlUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const kmlText = event.target?.result as string;
        const parser = new DOMParser();
        const kmlDom = parser.parseFromString(kmlText, 'text/xml');
        const geojson = toGeoJSON.kml(kmlDom);

        const imported = (geojson.features as any[])
          .map((feature: any, index: number) => {
            if (!feature?.geometry) return null;
            const { type, coordinates } = feature.geometry;
            if (type !== 'Polygon' && type !== 'MultiPolygon') return null;
            
            const cleanCoords = sanitizeCoordinates(coordinates);
            if (!cleanCoords) return null;

            return {
              tempId: `pending-${index}`,
              name: feature.properties?.name || `Pasto ${index + 1}`,
              geometry: { 
                type: 'Feature',
                geometry: { type, coordinates: cleanCoords },
                properties: feature.properties || {}
              },
              retiro_id: selectedRetiro || '',
              capacity: ''
            };
          })
          .filter(Boolean);

        if (imported.length > 0) {
          const groupsMap = new Map<string, any[]>();
          imported.forEach(p => {
            if (!p) return;
            const exactMatch = retiros.find(r => r.name.toLowerCase() === p.name.toLowerCase());
            if (exactMatch) {
              p.retiro_id = exactMatch.id;
              const pref = exactMatch.name;
              if (!groupsMap.has(pref)) groupsMap.set(pref, []);
              groupsMap.get(pref)!.push(p);
              return;
            }

            const match = p.name.match(/^([a-zA-Z\s-]+?)([\s-]*\d.*)?$/);
            let prefix = match && match[1].trim() ? match[1].trim() : 'Geral';
            prefix = prefix.replace(/[-_]$/, '').trim();
            if (!prefix) prefix = 'Geral';
            
            if (!groupsMap.has(prefix)) groupsMap.set(prefix, []);
            groupsMap.get(prefix)!.push(p);
          });

          const groupsArray = Array.from(groupsMap.entries()).map(([prefix, items]) => {
            const existingRetiro = retiros.find(r => r.name.toLowerCase() === prefix.toLowerCase());
            return {
              prefix,
              pastures: items,
              assignedRetiroId: existingRetiro ? existingRetiro.id : '',
              newRetiroName: ''
            };
          });

          setPrefixGroups(groupsArray);
          setPendingPastures(imported);
          const firstImported = imported.find(i => i !== null);
          if (firstImported) {
            setSelectedPendingId(firstImported.tempId);
          }
          setShowPrefixModal(true);
        } else {
          alert('Nenhum polígono válido encontrado neste arquivo.');
        }
      } catch (err) {
        console.error('KML parsing error:', err);
        alert('Erro ao processar KML. Verifique se o arquivo é válido.');
      } finally {
        setLoading(false);
        e.target.value = '';
      }
    };
    reader.readAsText(file);
  };

  const applyPrefixGroups = async () => {
    setLoading(true);
    let updatedPending = [...pendingPastures];
    let newRetirosData = [...retiros];

    try {
      for (const group of prefixGroups) {
        let targetRetiroId = group.assignedRetiroId;
        
        if (!targetRetiroId && group.newRetiroName && profile?.farm_id) {
          const { data, error } = await supabase.from('retiros').insert({
            name: group.newRetiroName,
            farm_id: profile.farm_id
          }).select().single();

          if (error) throw error;
          if (data) {
            targetRetiroId = data.id;
            newRetirosData.push(data);
          }
        }

        if (targetRetiroId) {
          const groupTempIds = group.pastures.map(p => p.tempId);
          updatedPending = updatedPending.map(p => 
            groupTempIds.includes(p.tempId) ? { ...p, retiro_id: targetRetiroId } : p
          );
        }
      }

      setRetiros(newRetirosData.sort((a,b) => a.name.localeCompare(b.name)));
      setPendingPastures(updatedPending);
      setShowPrefixModal(false);
    } catch (e: any) {
      alert('Erro ao aplicar retiros: ' + e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAllPending = async () => {
    if (pendingPastures.length === 0) return;
    
    const unassigned = pendingPastures.some(p => !p.retiro_id);
    if (unassigned) {
      alert('Por favor, atribua todos os pastos a um retiro antes de salvar.');
      return;
    }

    setLoading(true);
    const toInsert = pendingPastures.map(p => ({
      name: p.name,
      geometry: p.geometry,
      retiro_id: p.retiro_id,
      capacity: Number(p.capacity) || 0
    }));

    const { error } = await supabase.from('pastures').insert(toInsert);
    
    if (error) {
      alert('Erro ao salvar pastos: ' + error.message);
    } else {
      setPendingPastures([]);
      setSelectedPendingId(null);
      fetchData();
      alert('Pastos importados com sucesso!');
    }
    setLoading(false);
  };

  const updatePendingPasture = (tempId: string, updates: any) => {
    setPendingPastures(prev => prev.map(p => p.tempId === tempId ? { ...p, ...updates } : p));
  };

  const handleUpdatePasture = async () => {
    if (!editingPasture) return;
    setLoading(true);
    const { error } = await supabase
      .from('pastures')
      .update({
        name: editingPasture.name,
        retiro_id: editingPasture.retiro_id,
        capacity: Number(editingPasture.capacity) || 0
      })
      .eq('id', editingPasture.id);
    
    if (error) {
      alert('Erro ao atualizar: ' + error.message);
    } else {
      const oldLot = lots.find(l => l.pasture_id === editingPasture.id);
      if (oldLot && oldLot.id !== editingLotId) {
        await supabase.from('lots').update({ pasture_id: null }).eq('id', oldLot.id);
      }
      if (editingLotId && (!oldLot || oldLot.id !== editingLotId)) {
        await supabase.from('lots').update({ pasture_id: editingPasture.id }).eq('id', editingLotId);
      }

      await fetchData();
      setEditingPasture(null);
      setEditingLotId('');
      alert('Pasto atualizado com sucesso!');
    }
    setLoading(false);
  };

  const handleDeletePasture = async () => {
    if (!editingPasture) return;
    if (!confirm(`Deseja excluir o pasto ${editingPasture.name}?`)) return;
    setLoading(true);
    const { error } = await supabase.from('pastures').delete().eq('id', editingPasture.id);
    
    if (error) {
      alert('Erro ao excluir: ' + error.message);
    } else {
      const oldLot = lots.find(l => l.pasture_id === editingPasture.id);
      if (oldLot) await supabase.from('lots').update({ pasture_id: null }).eq('id', oldLot.id);

      await fetchData();
      setEditingPasture(null);
      setEditingLotId('');
    }
    setLoading(false);
  };

  const handleCreateReservoir = async () => {
    if (!editingPasture || !newReservoirName) return;
    setLoading(true);
    const { error } = await supabase.from('reservoirs').insert({
      pasture_id: editingPasture.id,
      name: newReservoirName,
      capacity_kg: Number(newReservoirCapacity) || 10
    });
    if (error) {
      alert('Erro ao criar cocho: ' + error.message);
    } else {
      await fetchData();
      setNewReservoirName('');
      setNewReservoirCapacity('500');
    }
    setLoading(false);
  };

  const handleCreateLotAssociated = async () => {
    if (!profile?.farm_id || !editingPasture || !newLotName || !newLotCount) return;
    setLoading(true);

    const { data, error } = await supabase.from('lots').insert({
      farm_id: profile.farm_id,
      name: newLotName,
      animal_count: Number(newLotCount),
      pasture_id: editingPasture.id,
      supplement_id: newLotSupplementId || null
    }).select().single();

    if (error) {
      alert('Erro ao criar lote: ' + error.message);
    } else if (data) {
      await fetchData();
      setEditingLotId(data.id);
      setIsCreatingLot(false);
      setNewLotName('');
      setNewLotCount('');
      setNewLotSupplementId('');
    }
    setLoading(false);
  };

  const handleDeleteReservoir = async (id: string) => {
    setLoading(true);
    const { error } = await supabase.from('reservoirs').delete().eq('id', id);
    if (!error) await fetchData();
    setLoading(false);
  };

  // Build GeoJSON for saved pastures
  const combinedGeoJSON = {
    type: 'FeatureCollection',
    features: pastures
      .map(p => {
        if (!p.geometry) return null;
        
        let geoFeature = p.geometry;
        if (geoFeature.geometry) {
          geoFeature = geoFeature.geometry;
        }
        
        const type = geoFeature.type;
        const coordinates = geoFeature.coordinates;
        
        if (type !== 'Polygon' && type !== 'MultiPolygon') return null;
        
        const cleanCoords = sanitizeCoordinates(coordinates);
        if (!cleanCoords) return null;

        return {
          type: 'Feature',
          id: p.id,
          geometry: { type, coordinates: cleanCoords },
          properties: { 
            ...(p.geometry.properties || {}), 
            name: p.name,
            retiro_id: p.retiro_id,
            capacity: p.capacity
          }
        };
      })
      .filter(Boolean)
  };

  const pendingGeoJSON = {
    type: 'FeatureCollection',
    features: pendingPastures.map(p => {
      const feature = p.geometry;
      return {
        ...feature,
        id: p.tempId,
        properties: { 
          ...feature.properties, 
          name: p.name,
          retiro_id: p.retiro_id,
          capacity: p.capacity
        }
      };
    })
  };

  if (loading && !showPrefixModal && !editingPasture) {
    return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: 'var(--main-bg)' }}>Processando requisições...</div>;
  }

  return (
    <div className="reveal page-container">
      <p>Pastures component content here...</p>
    </div>
  );
};

export default Pastures;