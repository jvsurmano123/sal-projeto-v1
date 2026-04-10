import { get, update, del } from 'idb-keyval';
import { supabase } from './supabase';

const PENDING_QUEUE_KEY = 'pending_distributions_queue';
const MAX_RETRIES = 5;
const BASE_RETRY_DELAY_MS = 30000; // 30 seconds
const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024; // 5MB per photo
const MAX_QUEUE_SIZE = 200;
let isSyncing = false; // Global sync lock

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
  retryCount?: number;
  lastAttempt?: string;
  syncError?: string;
  createdAt?: string;
}

async function compressImage(base64Str: string, maxWidth = 800, quality = 0.6): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!base64Str || typeof base64Str !== 'string') {
      reject(new Error('Invalid base64 string'));
      return;
    }
    const img = new Image();
    img.onload = () => {
      try {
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
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        if (!compressed || compressed === 'data:,') {
          reject(new Error('Failed to compress image'));
          return;
        }
        resolve(compressed);
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error('Failed to load image for compression'));
    img.src = base64Str;
  });
}

function validatePendingDistribution(data: Omit<PendingDistribution, 'id'>): string | null {
  if (!data.lot_id) return 'lot_id é obrigatório';
  if (!data.amount_delivered_kg || data.amount_delivered_kg <= 0) return 'Quantidade deve ser positiva';
  if (data.amount_delivered_kg > 50000) return 'Quantidade excede limite máximo (50.000 kg)';
  if (!data.delivery_date) return 'Data de entrega é obrigatória';

  const photoFields = [
    data.cocho_before_photo_base64,
    data.cocho_after_photo_base64,
    data.reservoir_before_photo_base64,
    data.reservoir_after_photo_base64
  ];

  for (const photo of photoFields) {
    if (photo) {
      const byteSize = new Blob([photo]).size;
      if (byteSize > MAX_PHOTO_SIZE_BYTES) {
        return 'Foto excede tamanho máximo (5MB)';
      }
    }
  }

  return null;
}


export async function addPendingDistribution(data: PendingDistribution): Promise<string | null> {
  const validationError = validatePendingDistribution(data);
  if (validationError) {
    console.error('Validation failed:', validationError);
    throw new Error(validationError);
  }

  const queue = await getPendingDistributions();
  
  // Anti-duplication check: if an item with same lot_id and amount was added in the last 10 seconds, skip
  const now = Date.now();
  const duplicate = queue.find(item => 
    item.lot_id === data.lot_id && 
    item.amount_delivered_kg === data.amount_delivered_kg &&
    item.createdAt && (now - new Date(item.createdAt).getTime() < 10000)
  );

  if (duplicate) {
    console.warn('Duplicate distribution detected in queue, ignoring:', data.lot_id);
    return duplicate.id || null;
  }

  if (queue.length >= MAX_QUEUE_SIZE) {
    throw new Error(`Fila de sincronização cheia (${MAX_QUEUE_SIZE} itens). Sincronize antes de adicionar mais.`);
  }

  const id = (data as any).id || crypto.randomUUID();

  const compressedData = { ...data };
  
  // Parallel compression for speed
  const compressionJobs = [
    { key: 'cocho_before_photo_base64', val: data.cocho_before_photo_base64 },
    { key: 'cocho_after_photo_base64', val: data.cocho_after_photo_base64 },
    { key: 'reservoir_before_photo_base64', val: data.reservoir_before_photo_base64 },
    { key: 'reservoir_after_photo_base64', val: data.reservoir_after_photo_base64 }
  ].filter(job => job.val);

  await Promise.all(compressionJobs.map(async job => {
    try {
      (compressedData as any)[job.key] = await compressImage(job.val!, 800, 0.5);
    } catch (err) {
      console.warn(`Failed to compress ${job.key}, using original:`, err);
    }
  }));

  const newItem: PendingDistribution = {
    ...compressedData,
    id,
    retryCount: 0,
    lastAttempt: undefined,
    syncError: undefined,
    createdAt: new Date().toISOString()
  };

  try {
    await update(PENDING_QUEUE_KEY, (val: any) => {
      const currentQueue = Array.isArray(val) ? val : [];
      // Final sanity check before adding: don't add the exact same ID twice
      if (currentQueue.some((item: any) => item.id === id)) return currentQueue;
      return [...currentQueue, newItem];
    });
    window.dispatchEvent(new CustomEvent('sync-queued'));
    return id;
  } catch (err) {
    console.error('Failed to save to IndexedDB:', err);
    if (err instanceof DOMException && err.name === 'QuotaExceededError') {
      throw new Error('Armazenamento local cheio. Sincronize registros pendentes.');
    }
    throw err;
  }
}

export async function getPendingDistributions(): Promise<PendingDistribution[]> {
  try {
    const queue = await get(PENDING_QUEUE_KEY);
    return Array.isArray(queue) ? queue : [];
  } catch {
    return [];
  }
}

export async function getPendingCount(): Promise<number> {
  const queue = await getPendingDistributions();
  return queue.length;
}

export async function clearPendingDistributions() {
  await del(PENDING_QUEUE_KEY);
  window.dispatchEvent(new CustomEvent('sync-completed'));
}

export async function removePendingDistribution(id: string) {
  await update(PENDING_QUEUE_KEY, (val: any) => {
    const queue = Array.isArray(val) ? val : [];
    return queue.filter((item: PendingDistribution) => item.id !== id);
  });
}

async function updateRetryCount(id: string, error: string) {
  await update(PENDING_QUEUE_KEY, (val: any) => {
    const queue = Array.isArray(val) ? val : [];
    return queue.map((item: PendingDistribution) => {
      if (item.id === id) {
        const retryCount = (item.retryCount || 0) + 1;
        return {
          ...item,
          retryCount,
          lastAttempt: new Date().toISOString(),
          syncError: error
        };
      }
      return item;
    });
  });
}

function getRetryDelay(retryCount: number): number {
  const delay = BASE_RETRY_DELAY_MS * Math.pow(2, Math.min(retryCount, 5));
  const jitter = delay * 0.2 * Math.random();
  return Math.min(delay + jitter, 3600000); // Cap at 1 hour
}

function shouldRetry(item: PendingDistribution): boolean {
  if ((item.retryCount || 0) >= MAX_RETRIES) return false;

  if (item.lastAttempt) {
    const lastAttempt = new Date(item.lastAttempt).getTime();
    const delay = getRetryDelay(item.retryCount || 0);
    if (Date.now() - lastAttempt < delay) return false;
  }

  return true;
}

async function uploadPhoto(base64DataUrl: string, fieldType: string): Promise<string | null> {
  try {
    const res = await fetch(base64DataUrl);
    if (!res.ok) throw new Error('Failed to fetch blob from base64');
    const blob = await res.blob();
    const fileName = `${Date.now()}_${fieldType}_${Math.random().toString(36).slice(2, 8)}.jpg`;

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

async function syncSingleItem(item: PendingDistribution, userId: string): Promise<boolean> {
  if (!shouldRetry(item)) {
    console.warn('Item exceeded max retries or backoff not elapsed:', item.id);
    return false;
  }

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
      id: item.id, // Idempotency key: uses local UUID as Primary Key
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

    if (error) {
      if (error.code === '23505') { // Unique violation (already synced)
        console.warn('Item already synced, removing from queue:', item.id);
        if (item.id) await removePendingDistribution(item.id);
        return true;
      }
      throw error;
    }

    if (item.id) {
      await removePendingDistribution(item.id);
      window.dispatchEvent(new CustomEvent('sync-completed', { detail: { id: item.id } }));
    }
    return true;
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    console.error('Failed to sync item:', item.id, errorMessage);
    await updateRetryCount(item.id!, errorMessage);
    return false;
  }
}

export async function syncPendingData(): Promise<{ synced: number; failed: number; total: number }> {
  if (isSyncing) {
    console.log('Sync already in progress, skipping...');
    return { synced: 0, failed: 0, total: 0 };
  }

  const pending = await getPendingDistributions();
  if (pending.length === 0) {
    window.dispatchEvent(new CustomEvent('sync-status-change', { detail: { status: 'idle' } }));
    return { synced: 0, failed: 0, total: 0 };
  }

  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    console.log('Cannot sync: no active session');
    return { synced: 0, failed: pending.length, total: pending.length };
  }

  const userId = session.user.id;
  const retryableItems = pending.filter(shouldRetry);

  if (retryableItems.length === 0) {
    console.log('No items ready for retry');
    window.dispatchEvent(new CustomEvent('sync-status-change', { detail: { status: 'backoff' } }));
    return { synced: 0, failed: pending.length - retryableItems.length, total: pending.length };
  }

  try {
    isSyncing = true;
    window.dispatchEvent(new CustomEvent('sync-status-change', { detail: { status: 'syncing' } }));
    console.log(`Syncing ${retryableItems.length} of ${pending.length} pending items...`);

    const results = await Promise.allSettled(
      retryableItems.map(item => syncSingleItem(item, userId))
    );

    const synced = results.filter(r => r.status === 'fulfilled' && r.value).length;
    const failed = retryableItems.length - synced;

    console.log(`Sync complete: ${synced} synced, ${failed} failed, ${pending.length - retryableItems.length} in backoff`);

    window.dispatchEvent(new CustomEvent('sync-completed', { detail: { synced, failed } }));
    
    // Status depends on what's left
    const remaining = await getPendingCount();
    window.dispatchEvent(new CustomEvent('sync-status-change', { 
      detail: { status: remaining > 0 ? 'backoff' : 'idle' } 
    }));

    // Schedule automatic retry if there are still failed items
    if (failed > 0) {
      const remainingPending = await getPendingDistributions();
      const stillRetryable = remainingPending.filter(shouldRetry);
      if (stillRetryable.length > 0) {
        const nextRetry = Math.min(...stillRetryable.map(item => {
          const lastAttempt = item.lastAttempt ? new Date(item.lastAttempt).getTime() : 0;
          return lastAttempt + getRetryDelay(item.retryCount || 0);
        }));
        const delay = Math.max(nextRetry - Date.now(), 0);
        console.log(`Scheduling automatic retry in ${Math.round(delay / 1000)}s for ${stillRetryable.length} items`);
        setTimeout(() => {
          if (navigator.onLine) syncPendingData();
        }, delay);
      }
    }

    return { synced, failed, total: pending.length };
  } finally {
    isSyncing = false;
  }
}

export function setupOfflineSyncListeners() {
  let syncTimeout: ReturnType<typeof setTimeout> | null = null;

  window.addEventListener('online', () => {
    console.log('App is online. Attempting to sync offline data...');
    if (syncTimeout) clearTimeout(syncTimeout);
    syncTimeout = setTimeout(() => {
      syncPendingData();
      syncTimeout = null;
    }, 2000);
  });

  window.addEventListener('offline', () => {
    console.log('App is offline.');
    if (syncTimeout) {
      clearTimeout(syncTimeout);
      syncTimeout = null;
    }
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.ready.then(registration => {
      if ('sync' in registration) {
        (registration as any).sync.register('sync-distributions').catch(() => {
          console.log('Background sync registration failed, falling back to online event');
        });
      }
    }).catch(() => {
      console.log('Service worker not ready for background sync');
    });
  }
}

export async function forceSyncPendingData() {
  const pending = await getPendingDistributions();
  if (pending.length === 0) return { synced: 0, failed: 0, total: 0 };

  const resetPending = pending.map(item => ({
    ...item,
    retryCount: 0,
    lastAttempt: undefined,
    syncError: undefined
  }));

  await update(PENDING_QUEUE_KEY, () => resetPending);
  return syncPendingData();
}

export async function getQueueStatus() {
  const pending = await getPendingDistributions();
  const ready = pending.filter(shouldRetry).length;
  const inBackoff = pending.length - ready;
  const maxRetriesExceeded = pending.filter(p => (p.retryCount || 0) >= MAX_RETRIES).length;

  return {
    total: pending.length,
    ready,
    inBackoff,
    maxRetriesExceeded,
    oldestItem: pending.length > 0 ? pending.reduce((oldest, item) => {
      const itemDate = item.createdAt ? new Date(item.createdAt).getTime() : Date.now();
      const oldestDate = oldest.createdAt ? new Date(oldest.createdAt).getTime() : 0;
      return itemDate < oldestDate ? item : oldest;
    }) : null
  };
}
