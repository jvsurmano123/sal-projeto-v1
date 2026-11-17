import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import type { Pasture, Profile, Retiro } from '@/types';
import { PastureMap } from './PastureMap';
import { Upload, Layers, Monitor } from 'lucide-react';
import { toast } from 'sonner';
import { useOfflineData } from '@/hooks/useOfflineData';
import {
  sanitizeCoordinates,
  parseKmlToPastures,
  normalizarNomePasto,
  prefixoDoNomeDoPasto,
  separarPastosDuplicados,
} from '@/utils/pastureGeo';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { getHerdContextKey } from '@/lib/offlineContext';

interface Props {
  profile: Profile | null;
}

interface PrefixGroup {
  prefix: string;
  pastures: any[];
  assignedRetiroId: string;
  newRetiroName: string;
}

export const PastureImportacaoPage: React.FC<Props> = ({ profile }) => {
  const [pendingPastures, setPendingPastures] = useState<any[]>([]);
  const [selectedPendingId, setSelectedPendingId] = useState<string | null>(
    null
  );
  const [prefixGroups, setPrefixGroups] = useState<PrefixGroup[]>([]);
  const [showPrefixModal, setShowPrefixModal] = useState(false);
  const [defaultRetiroForImport, setDefaultRetiroForImport] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const showPastureMap = useMediaQuery('(min-width: 1025px)');

  const contextKey = getHerdContextKey(profile);

  const {
    data: retiros,
    loading: retirosLoading,
    refresh: refreshRetiros,
  } = useOfflineData<Retiro>({
    key: `retiros_${profile?.farm_id}_${contextKey}`,
    tableName: 'retiros',
    filter: (q) => {
      let query = q.eq('farm_id', profile?.farm_id).order('name');
      if (profile?.role === 'foreman' && profile.retiro_ids?.length) {
        query = query.in('id', profile.retiro_ids);
      }
      return query;
    },
    dependencies: [profile?.farm_id, contextKey],
    enabled: !!profile?.farm_id,
  });

  const {
    data: pastures,
    loading: pasturesLoading,
    refresh: refreshPastures,
  } = useOfflineData<Pasture>({
    key: `pastures_${profile?.farm_id}_${contextKey}`,
    tableName: 'pastures',
    select: '*, retiros!inner(*)',
    filter: (q) => {
      let query = q
        .select('*, retiros!inner(*)')
        .eq('retiros.farm_id', profile?.farm_id)
        .order('name');
      if (profile?.role === 'foreman' && profile.retiro_ids?.length) {
        query = query.in('retiro_id', profile.retiro_ids);
      }
      return query;
    },
    dependencies: [profile?.farm_id, contextKey],
    enabled: !!profile?.farm_id,
  });

  const loading = retirosLoading || pasturesLoading || isSubmitting;

  const fetchPasturesAfterImport = async () => {
    await refreshPastures();
    await refreshRetiros();
  };

  const combinedGeoJSON = useMemo(
    () => ({
      type: 'FeatureCollection' as const,
      features: pastures
        .map((p) => {
          if (!p.geometry) return null;
          const featGeom = p.geometry.geometry || p.geometry;
          const type = featGeom.type;
          const coordinates = featGeom.coordinates;

          if (type !== 'Polygon' && type !== 'MultiPolygon') return null;

          const cleanCoords = sanitizeCoordinates(coordinates);
          if (!cleanCoords) return null;

          return {
            type: 'Feature' as const,
            id: p.id,
            geometry: { ...featGeom, coordinates: cleanCoords },
            properties: {
              ...(p.geometry.properties || {}),
              name: p.name,
            },
          };
        })
        .filter(Boolean),
    }),
    [pastures]
  );

  const pendingGeoJSON = {
    type: 'FeatureCollection' as const,
    features: pendingPastures.map((p) => ({
      ...p.geometry,
      id: p.tempId,
      properties: { ...p.geometry.properties, name: p.name },
    })),
  };

  const handleKmlUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsSubmitting(true);
    const reader = new FileReader();
    // Falha de leitura (arquivo removido, sem permissão…): libera a tela
    reader.onerror = () => {
      toast.error('Não foi possível ler o arquivo. Tente selecioná-lo de novo.');
      setIsSubmitting(false);
      e.target.value = '';
    };
    reader.onabort = reader.onerror;
    reader.onload = async (event) => {
      try {
        const kmlText = event.target?.result as string;
        const parser = new DOMParser();
        const kmlDom = parser.parseFromString(kmlText, 'text/xml');

        // Validação robusta de XML malformado ou binário enviado (ex: .kmz)
        const parserError = kmlDom.getElementsByTagName('parsererror');
        if (parserError.length > 0) {
          toast.error('Erro ao ler o arquivo. Verifique se não é um arquivo .kmz ou se o KML está malformado.');
          setIsSubmitting(false);
          return;
        }

        const parsedPastures = parseKmlToPastures(kmlDom);

        // Mapear propriedades adicionais que a UI exige
        const imported = parsedPastures.map((p) => ({
          ...p,
          retiro_id: defaultRetiroForImport || '',
          capacity: '',
        }));

        if (imported.length > 0) {
          const retiroPorNome = new Map(retiros.map((r) => [normalizarNomePasto(r.name), r]));
          const groupsMap = new Map<string, any[]>();
          imported.forEach((p) => {
            if (!p) return;
            const exactMatch = retiroPorNome.get(normalizarNomePasto(p.name));
            if (exactMatch) {
              p.retiro_id = exactMatch.id;
              const pref = exactMatch.name;
              if (!groupsMap.has(pref)) groupsMap.set(pref, []);
              groupsMap.get(pref)!.push(p);
              return;
            }

            // Prefixo com letras acentuadas ("São José 12" → "São José")
            const prefix = prefixoDoNomeDoPasto(p.name);

            if (!groupsMap.has(prefix)) groupsMap.set(prefix, []);
            groupsMap.get(prefix)!.push(p);
          });

          const groupsArray = Array.from(groupsMap.entries()).map(
            ([prefix, items]) => {
              const existingRetiro = retiroPorNome.get(normalizarNomePasto(prefix));
              return {
                prefix,
                pastures: items,
                assignedRetiroId: existingRetiro ? existingRetiro.id : '',
                newRetiroName: '',
              };
            }
          );

          setPrefixGroups(groupsArray);
          setPendingPastures(imported);
          const firstImported = imported.find((i) => i !== null);
          if (firstImported) {
            setSelectedPendingId(firstImported.tempId);
          }
          setShowPrefixModal(true);
        } else {
          toast.error('Nenhum polígono válido encontrado.');
        }
      } catch {
        toast.error('Erro ao processar KML. Verifique o arquivo.');
      } finally {
        setIsSubmitting(false);
        e.target.value = '';
      }
    };
    reader.readAsText(file);
  };

  const applyPrefixGroups = async () => {
    setIsSubmitting(true);
    let updatedPending = [...pendingPastures];
    // Retiros criados nesta rodada ficam gravados no grupo: se algo falhar e o
    // usuário tentar de novo, o retiro é reaproveitado em vez de criado de novo.
    const grupos = prefixGroups.map((g) => ({ ...g }));
    const retiroPorNome = new Map(retiros.map((r) => [normalizarNomePasto(r.name), r.id]));

    try {
      for (const group of grupos) {
        let targetRetiroId = group.assignedRetiroId;
        const nomeNovo = group.newRetiroName.trim();

        if (!targetRetiroId && nomeNovo && profile?.farm_id) {
          const existente = retiroPorNome.get(normalizarNomePasto(nomeNovo));
          if (existente) {
            targetRetiroId = existente;
          } else {
            const { data, error } = await supabase
              .from('retiros')
              .insert({
                name: nomeNovo,
                farm_id: profile.farm_id,
              })
              .select()
              .single();

            if (error) throw error;
            if (data) {
              targetRetiroId = data.id;
              retiroPorNome.set(normalizarNomePasto(nomeNovo), data.id);
            }
          }
          group.assignedRetiroId = targetRetiroId;
          group.newRetiroName = '';
        }

        if (targetRetiroId) {
          const groupTempIds = new Set(group.pastures.map((p) => p.tempId));
          updatedPending = updatedPending.map((p) =>
            groupTempIds.has(p.tempId)
              ? { ...p, retiro_id: targetRetiroId }
              : p
          );
        }
      }

      setPendingPastures(updatedPending);
      setShowPrefixModal(false);
      toast.success('Retiros vinculados aos polígonos.');
    } catch (e: any) {
      toast.error('Erro ao aplicar retiros: ' + e.message);
    } finally {
      setPrefixGroups(grupos);
      await refreshRetiros();
      setIsSubmitting(false);
    }
  };

  const handleSaveAllPending = async () => {
    if (pendingPastures.length === 0) return;

    const unassigned = pendingPastures.some((p) => !p.retiro_id);
    if (unassigned) {
      toast.info('Atribua todos os pastos a um retiro primeiro.');
      return;
    }

    if (!navigator.onLine) {
      toast.error('Precisa de internet para salvar os pastos importados.');
      return;
    }

    // Não duplica pasto que o retiro já tem (mesmo nome, sem acento/caixa).
    // Compara com o servidor, não com a lista em cache: ela pode estar velha
    // (outro aparelho importou o mesmo KML) e, para o capataz, só tem os retiros dele.
    setIsSubmitting(true);
    const retiroIds = Array.from(new Set(pendingPastures.map((p) => p.retiro_id as string)));
    const { data: existentesNoServidor, error: erroExistentes } = await supabase
      .from('pastures')
      .select('name, retiro_id')
      .in('retiro_id', retiroIds);
    setIsSubmitting(false);
    if (erroExistentes) {
      toast.error('Não foi possível conferir os pastos já cadastrados. Tente de novo.', {
        description: erroExistentes.message,
      });
      return;
    }
    const { novos, ignorados } = separarPastosDuplicados(pendingPastures, [
      ...pastures,
      ...((existentesNoServidor ?? []) as { name: string; retiro_id: string }[]),
    ]);
    if (ignorados.length > 0) {
      const nomes = ignorados.map((p) => p.name);
      toast.warning(`${ignorados.length} pasto(s) já existem no retiro e foram pulados.`, {
        description: nomes.slice(0, 8).join(', ') + (nomes.length > 8 ? '…' : ''),
        duration: 10000,
      });
    }
    if (novos.length === 0) {
      setPendingPastures([]);
      setSelectedPendingId(null);
      return;
    }

    setIsSubmitting(true);
    const toInsert = novos.map((p) => ({
      name: String(p.name).trim(),
      geometry: p.geometry,
      retiro_id: p.retiro_id,
      capacity: Number(p.capacity) || 0,
    }));

    const { error } = await supabase.from('pastures').insert(toInsert);

    if (error) {
      toast.error('Erro ao salvar pastos: ' + error.message);
    } else {
      setPendingPastures([]);
      setSelectedPendingId(null);
      await fetchPasturesAfterImport();
      toast.success(`Importação geográfica concluída: ${novos.length} pasto(s) novo(s).`);
    }
    setIsSubmitting(false);
  };

  const updatePendingPasture = (tempId: string, updates: any) => {
    setPendingPastures((prev) =>
      prev.map((p) => (p.tempId === tempId ? { ...p, ...updates } : p))
    );
  };

  if (loading && !showPrefixModal && pendingPastures.length === 0) {
    return (
      <div className="space-y-4 p-4">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-72" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          Importação geográfica
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Envie um arquivo KML, vincule retiros e salve os polígonos no mapa
        </p>
      </div>

      {retiros.length === 0 ? (
        <Card className="max-w-lg mx-auto p-6 text-center">
          <p className="text-muted-foreground mb-4">
            Cadastre ao menos um retiro antes de importar pastos por KML.
          </p>
          <Button asChild>
            <Link to="/pastos/retiros">Cadastrar retiros</Link>
          </Button>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Painel de importação */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex justify-between items-center flex-wrap gap-3">
              <CardTitle className="text-xs font-semibold uppercase tracking-wider text-signal">
                Importação Geográfica
              </CardTitle>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  className="gap-2"
                  disabled={loading}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={16} /> Importar KML
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".kml"
                  onChange={handleKmlUpload}
                  className="hidden"
                  disabled={loading}
                />
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Retiro padrão */}
            <Select
              value={defaultRetiroForImport || 'none'}
              onValueChange={(val) => setDefaultRetiroForImport(val === 'none' ? '' : val)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Retiro padrão (opcional)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Retiro padrão (opcional)</SelectItem>
                {retiros.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Se escolhido, novos polígonos começam com esse retiro; você pode
              alterar por item ou usar a separação inteligente.
            </p>

            {/* Lista de pastos pendentes */}
            {pendingPastures.length > 0 ? (
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <Badge variant="secondary" className="text-xs">
                    {pendingPastures.length} polígonos detectados
                  </Badge>
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-xs gap-1"
                    onClick={() => setShowPrefixModal(true)}
                  >
                    <Layers size={12} /> Separar
                  </Button>
                </div>
                <div className="max-h-[300px] overflow-y-auto border rounded-none p-2 space-y-2">
                  {pendingPastures.map((p) => (
                    <div
                      key={p.tempId}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedPendingId(p.tempId)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedPendingId(p.tempId);
                        }
                      }}
                      className={`p-3 rounded-lg border-l-4 cursor-pointer ${
                        selectedPendingId === p.tempId
                          ? 'bg-accent/5'
                          : 'bg-transparent'
                      } ${
                        p.retiro_id
                          ? 'border-l-[#c9e265]'
                          : 'border-l-destructive'
                      }`}
                    >
                      <Input
                        placeholder="Nome do Pasto"
                        value={p.name}
                        onChange={(e) =>
                          updatePendingPasture(p.tempId, {
                            name: e.target.value,
                          })
                        }
                        className="mb-2 text-sm h-8"
                      />
                      <div className="flex gap-2">
                        <Select
                          value={p.retiro_id || 'none'}
                          onValueChange={(v) =>
                            updatePendingPasture(p.tempId, {
                              retiro_id: v === 'none' ? '' : v,
                            })
                          }
                        >
                          <SelectTrigger className="text-xs h-8 flex-[2]">
                            <SelectValue placeholder="Retiro..." />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">Retiro...</SelectItem>
                            {retiros.map((r) => (
                              <SelectItem key={r.id} value={r.id}>
                                {r.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Input
                          type="number"
                          placeholder="Cap. (UA)"
                          value={p.capacity || ''}
                          onChange={(e) =>
                            updatePendingPasture(p.tempId, {
                              capacity: e.target.value,
                            })
                          }
                          className="text-xs h-8 flex-1"
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Button
                    className="flex-1"
                    onClick={handleSaveAllPending}
                    disabled={loading}
                  >
                    Salvar Tudo
                  </Button>
                  <Button
                    variant="destructive"
                    className="flex-1"
                    onClick={() => {
                      setPendingPastures([]);
                      setSelectedPendingId(null);
                    }}
                    disabled={loading}
                  >
                    Cancelar
                  </Button>
                </div>
              </div>
            ) : (
              <div className="text-center py-6 opacity-50">
                <Upload size={32} className="mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">
                  Envie um arquivo KML para mapear os pastos.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Mapa de pré-visualização */}
        {showPastureMap ? (
          <PastureMap
            geojsonData={combinedGeoJSON}
            pendingGeoJSON={pendingGeoJSON}
            selectedFeatureId={selectedPendingId || undefined}
            onFeatureSelect={(f) => {
              if (f.id?.toString().startsWith('pending')) {
                setSelectedPendingId(f.id as string);
              }
            }}
            title="Pré-visualização"
            showBadge
          />
        ) : (
          <Card className="p-8 flex flex-col items-center justify-center text-center">
            <Monitor
              size={40}
              strokeWidth={1.75}
              className="text-signal mb-4"
              aria-hidden
            />
            <h3 className="text-lg font-bold mb-2">
              Pré-visualização no computador
            </h3>
            <p className="text-sm text-muted-foreground max-w-sm">
              O mapa de pré-visualização dos polígonos do KML está disponível
              apenas em telas largas (PC). Você pode enviar o arquivo e concluir
              a importação.
            </p>
          </Card>
        )}
      </div>

      {/* Dialog de separação inteligente */}
      <Dialog open={showPrefixModal} onOpenChange={setShowPrefixModal}>
        <DialogContent className="max-w-2xl max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Separação Inteligente por Retiro
            </DialogTitle>
            <p className="text-sm text-muted-foreground">
              {prefixGroups.length} agrupamentos detectados pelo prefixo do
              nome.
            </p>
          </DialogHeader>

          <div className="space-y-5 max-h-[60vh] overflow-y-auto pr-3">
            {prefixGroups.map((group, index) => (
              <div
                key={index}
                className="p-4 rounded-none border-l-4 border-l-[#c9e265] bg-muted/30"
              >
                <div className="flex justify-between items-center mb-3">
                  <div>
                    <span className="text-base font-semibold">
                      Grupo: {group.prefix}
                    </span>
                    <Badge variant="secondary" className="ml-2 text-xs">
                      {group.pastures.length} pastos mapeados
                    </Badge>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground italic mb-4">
                  (Ex:{' '}
                  {group.pastures
                    .slice(0, 5)
                    .map((p) => p.name)
                    .join(', ')}
                  {group.pastures.length > 5 ? '...' : ''})
                </p>

                <div className="flex gap-4 items-center flex-wrap">
                  <div className="flex-1 min-w-[200px] space-y-1">
                    <Label className="text-xs font-semibold">
                      Selecionar Retiro Existente
                    </Label>
                    <Select
                      value={group.assignedRetiroId || 'none'}
                      onValueChange={(val) => {
                        const actualVal = val === 'none' ? '' : val;
                        setPrefixGroups((prev) =>
                          prev.map((g, i) =>
                            i === index
                              ? {
                                  ...g,
                                  assignedRetiroId: actualVal,
                                  newRetiroName: '',
                                }
                              : g
                          )
                        );
                      }}
                    >
                      <SelectTrigger className="text-sm">
                        <SelectValue placeholder="Selecione..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Selecione...</SelectItem>
                        {retiros.map((r) => (
                          <SelectItem key={r.id} value={r.id}>
                            {r.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <span className="text-xs text-muted-foreground font-semibold">
                    OU
                  </span>
                  <div className="flex-1 min-w-[200px] space-y-1">
                    <Label className="text-xs font-semibold">
                      Criar Novo Retiro
                    </Label>
                    <Input
                      placeholder={`Ex: Retiro ${group.prefix}`}
                      value={group.newRetiroName}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPrefixGroups((prev) =>
                          prev.map((g, i) =>
                            i === index
                              ? {
                                  ...g,
                                  newRetiroName: val,
                                  assignedRetiroId: '',
                                }
                              : g
                          )
                        );
                      }}
                      className="text-sm"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex gap-3 pt-4 border-t">
            <Button
              className="flex-[2]"
              onClick={applyPrefixGroups}
              disabled={loading}
            >
              {loading ? 'Aplicando...' : 'Aplicar Organização aos Pastos'}
            </Button>
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setShowPrefixModal(false)}
              disabled={loading}
            >
              Pular
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PastureImportacaoPage;
