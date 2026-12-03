import type { ClienteSupabase } from './clienteSupabase';
import { criarLeitorDeDocumentosSupabase } from './leitorDeDocumentosSupabase';
import { criarLeitorDeNutricaoSupabase } from './leitorDeNutricaoSupabase';
import { criarLeitorDePadroesSupabase } from './leitorDePadroesSupabase';
import { criarLeitorDePastagemSupabase } from './leitorDePastagemSupabase';
import { criarLeitorDeRebanhoSupabase } from './leitorDeRebanhoSupabase';

export function criarLeitoresDoNucleoSupabase(cliente: ClienteSupabase) {
  return {
    pastagem: criarLeitorDePastagemSupabase(cliente),
    padroes: criarLeitorDePadroesSupabase(cliente),
    rebanho: criarLeitorDeRebanhoSupabase(cliente),
    nutricao: criarLeitorDeNutricaoSupabase(cliente),
    documentos: criarLeitorDeDocumentosSupabase(cliente),
  };
}

export type LeitoresDoNucleo = ReturnType<typeof criarLeitoresDoNucleoSupabase>;
