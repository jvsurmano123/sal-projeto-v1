import { get, update, del } from 'idb-keyval';
import { supabase } from './supabase';

export interface PendingDistribution {
  id: string; // local uuid
  pasture_id: string;
  retiro_name?: string;
  amount_bags: number;
  product_name: string;
  date: string;
  reservoir_photo_base64?: string;
  cocho_photo_base64?: string;
}

const PENDING_QUEUE_KEY = 'pending_distributions';

// Add a generic photo upload helper
async function uploadBase64Photo(base64: string, path: string): Promise<string | null> {
  try {
    // Converts base64 to blob
    const fetchResponse = await fetch(base64);
    const blob = await fetchResponse.blob();

    const { data, error } = await supabase.storage
      .from('field_photos')
      .upload(path, blob, {
        contentType: blob.type,
        upsert: true
      });

    if (error) {
      console.error('Error uploading to Supabase Storage:', error);
      return null;
    }
    
    // Get public URL
    const { data: { publicUrl } } = supabase.storage
      .from('field_photos')
      .getPublicUrl(data.path);
      
    return publicUrl;
  } catch (err) {
    console.error('Failed to convert/upload base64:', err);
    return null;
  }
}

export async function addPendingDistribution(data: Omit<PendingDistribution, 'id'>) {
  const id = crypto.randomUUID();
  const newItem: PendingDistribution = { ...data, id };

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

export async function clearPendingDistributions() {
  await del(PENDING_QUEUE_KEY);
}

export async function removePendingDistribution(id: string) {
  await update(PENDING_QUEUE_KEY, (val: any) => {
    const queue = Array.isArray(val) ? val : [];
    return queue.filter((item: PendingDistribution) => item.id !== id);
  });
}

// Triggers synchronization
export async function syncPendingData() {
  if (!navigator.onLine) return; // double check

  const queue = await getPendingDistributions();
  if (queue.length === 0) return;

  console.log(`Starting sync of ${queue.length} items...`);

  for (const item of queue) {
    try {
      // 1. Upload photos if they exist
      if (item.reservoir_photo_base64) {
        await uploadBase64Photo(
          item.reservoir_photo_base64, 
          `reservoir_${item.id}.jpg`
        );
      }

      if (item.cocho_photo_base64) {
        await uploadBase64Photo(
          item.cocho_photo_base64, 
          `cocho_${item.id}.jpg`
        );
      }

      // 2. Insert into the database
      // Adjust this to match your actual salt_distributions table structure
      const { error } = await supabase
        .from('salt_distributions')
        .insert({
          pasture_id: item.pasture_id,
          date: item.date,
          amount_bags: item.amount_bags,
          // You might need notes, product_reference etc
          notes: `Offline Sync - ${item.product_name}`,
          // TODO: If you add photo columns, assign the returned URLs here
        });

      if (!error) {
         // Success! Remove from local queue
         await removePendingDistribution(item.id);
         console.log(`Successfully synced item ${item.id}`);
      } else {
        console.error(`Failed to sync item ${item.id}`, error);
      }

    } catch (err) {
      console.error(`Error processing sync for ${item.id}`, err);
    }
  }
}

// Global listener setup
export function setupOfflineSyncListeners() {
  window.addEventListener('online', () => {
    console.log('App is online. Attempting sync...');
    syncPendingData();
  });
  
  // Try to sync initially when app loads, just in case
  if (navigator.onLine) {
    syncPendingData();
  }
}
