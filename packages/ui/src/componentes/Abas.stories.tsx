import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';

import { Abas, type Aba } from './Abas';

const ABAS_DO_CLIENTE: readonly Aba[] = [
  { id: 'visao', rotulo: 'Visão' },
  { id: 'rebanho', rotulo: 'Rebanho' },
  { id: 'nutricao', rotulo: 'Nutrição' },
  { id: 'pastagem', rotulo: 'Pastagem' },
  { id: 'planos', rotulo: 'Planos' },
  { id: 'estoque', rotulo: 'Estoque', desabilitada: true },
  { id: 'documentos', rotulo: 'Documentos' },
];

function CatalogoDasAbas() {
  const [ativa, setAtiva] = useState('visao');
  const rotuloAtivo = ABAS_DO_CLIENTE.find((aba) => aba.id === ativa)?.rotulo;
  return (
    <div className="flex max-w-conteudo flex-col gap-8">
      <h1 className="text-titulo-1">Abas</h1>
      <Abas rotulo="Página do cliente" abas={ABAS_DO_CLIENTE} ativa={ativa} aoMudar={setAtiva}>
        <p className="pt-6 text-muted-foreground">Conteúdo da aba {rotuloAtivo}. Setas ← → trocam de aba.</p>
      </Abas>
    </div>
  );
}

const meta = {
  title: '01 · Design system/06 · Componentes · Base/Abas',
  component: CatalogoDasAbas,
} satisfies Meta<typeof CatalogoDasAbas>;

export default meta;

type Historia = StoryObj<typeof meta>;

export const Claro: Historia = { globals: { tema: 'claro' } };

export const Escuro: Historia = { globals: { tema: 'escuro' } };
