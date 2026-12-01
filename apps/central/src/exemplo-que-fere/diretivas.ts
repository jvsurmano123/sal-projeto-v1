import { createClient } from '@supabase/supabase-js';

// @ts-ignore
export const cliente = createClient;

// eslint-disable-next-line
export const converter = (valor: unknown): number => valor as number;
