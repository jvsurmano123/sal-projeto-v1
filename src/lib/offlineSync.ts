import { get, update, del } from 'idb-keyval';
import { supabase } from './supabase';

const PENDING_QUEUE_KEY = 'pending_distributions_queue';

export interface PendingDistribution {
  id?: string;
  lot_id: string;
  amount_delivered_kg: number;
  delivery_date: string;
  reservoir_id?: string;
  had_salt?: boolean;
  has_cocho?: boolean;
  cocho_before_photo_base64?: string;
  cocho_after_photo_base64?: string;
  reservoir_before_photo_base64?: string;
  reservoir_after_photo_base64?: string;
  latitude?: number;
  longitude?: number;
}

/**
 * Compresses a base64 image using HTML5 Canvas.
 */
async function compressImage(base64Str: string, maxWidth = 1200, quality = 0.7): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = base64Str;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let width = img.width;
      let height = img.height;

      if (width > maxWidth) {
        height = Math.round((height * maxWidth) / width);
        width = maxWidth;
      }

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
  });
}

export async function addPendingDistribution(data: Omit<PendingDistribution, 'id'>) {
  const id = crypto.randomUUID();
  
  // Compress photos if present
  const compressedData = { ...data };
  if (data.cocho_before_photo_base64) compressedData.cocho_before_photo_base64 = await compressImage(data.cocho_before_photo_base64);
  if (data.cocho_after_photo_base64) compressedData.cocho_after_photo_base64 = await compressImage(data.cocho_after_photo_base64);
  if (data.reservoir_before_photo_base64) compressedData.reservoir_before_photo_base64 = await compressImage(data.reservoir_before_photo_base64);
  if (data.reservoir_after_photo_base64) compressedData.reservoir_after_photo_base64 = await compressImage(data.reservoir_after_photo_base64);

  const newItem: PendingDistribution = { ...compressedData, id };

  await update(PENDING_QUEUE_KEY, (val: any) => {
    const queue = Array.isArray(val) ? val : [];
    return [...queue, newItem];
  });

  return id;
}

export async function getPendingDistributions(): Promise<PendingDistribution[]> {
  const queue = await get(PENDING_QUEUE_KEY);
  return Array.isArray(queue) ? queue : [];
}

export async function getPendingCount(): Promise<number> {
  const queue = await getPendingDistributions();
  return queue.length;
}

export async function clearPendingDistributions() {
  await del(PENDING_QUEUE_KEY);
}

export async function removePendingDistribution(id: string) {
  await update(PENDING_QUEUE_KEY, (val: any) => {
    const queue = Array.isArray(val) ? val : [];
    return queue.filter((item: PendingDistribution) => item.id !== id);
  });
}

/**
 * Uploads a base64 Data URL photo to Supabase storage.
 */
async function uploadPhoto(base64DataUrl: string, fieldType: string): Promise<string | null> {
  try {
    const res = await fetch(base64DataUrl);
    const blob = await res.blob();
    const fileName = `${Date.now()}_${fieldType}.jpg`;
    
    const { error } = await supabase.storage
      .from('field_photos')
      .upload(fileName, blob, {
        contentType: 'image/jpeg',
      });
      
    if (error) {
      console.error('Error uploading photo:', error);
      return null;
    }
    
    const { data: { publicUrl } } = supabase.storage.from('field_photos').getPublicUrl(fileName);
    return publicUrl;
  } catch (err) {
    console.error('Exception on photo upload', err);
    return null;
  }
}

/**
 * Iterates through pending queue and syncs to Supabase.
 */
export async function syncPendingData() {
  const pending = await getPendingDistributions();
  if (pending.length === 0) return;

  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return; // Can't sync if not logged in
  
  const userId = session.user.id;

  for (const item of pending) {
    try {
      let cocho_before_photo_url = null;
      let cocho_after_photo_url = null;
      let reservoir_before_photo_url = null;
      let reservoir_after_photo_url = null;

      if (item.cocho_before_photo_base64) {
        cocho_before_photo_url = await uploadPhoto(item.cocho_before_photo_base64, 'cocho_before');
      }
      if (item.cocho_after_photo_base64) {
        cocho_after_photo_url = await uploadPhoto(item.cocho_after_photo_base64, 'cocho_after');
      }
      if (item.reservoir_before_photo_base64) {
        reservoir_before_photo_url = await uploadPhoto(item.reservoir_before_photo_base64, 'res_before');
      }
      if (item.reservoir_after_photo_base64) {
        reservoir_after_photo_url = await uploadPhoto(item.reservoir_after_photo_base64, 'res_after');
      }

      const { error } = await supabase.from('distributions').insert({
        lot_id: item.lot_id,
        reservoir_id: item.reservoir_id || null,
        amount_delivered_kg: item.amount_delivered_kg,
        delivery_date: item.delivery_date,
        delivered_by: userId,
        had_salt: item.had_salt ?? false,
        has_cocho: item.has_cocho ?? true,
        cocho_before_photo_url,
        cocho_after_photo_url,
        reservoir_before_photo_url,
        reservoir_after_photo_url,
        latitude: item.latitude,
        longitude: item.longitude
      });

      if (!error && item.id) {
        await removePendingDistribution(item.id);
        // Dispatch custom event for UI updates
        window.dispatchEvent(new CustomEvent('sync-completed', { detail: { id: item.id } }));
      } else {
        console.error('Failed to sync item:', item, error);
      }
    } catch (err) {
      console.error('Exception syncing item:', item, err);
    }
  }
}

export function setupOfflineSyncListeners() {
  window.addEventListener('online', () => {
    console.log('App is online. Attempting to sync offline data...');
    syncPendingData();
  });
}
