// Utilitários compartilhados — barrel exports
export { cn } from '../../lib/utils';
export { supabase } from '../../lib/supabase';
export { checkConnectivity, onConnectivityChanged, getLastKnownConnectivity } from '../../utils/offline';
export { sanitizeCoordinates } from '../../utils/pastureGeo';
