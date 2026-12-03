import type { Meta, StoryObj } from '@storybook/react-vite';
import { BookOpen, CookingPot, ListChecks, Package, Sprout, Syringe, Tractor, Truck, UsersRound } from 'lucide-react';

import { TileDaGrade } from './TileDaGrade';

function GradeDeModulos() {
  return (
    <div className="flex w-98 flex-col gap-2 border border-border bg-background p-4">
      <div className="flex gap-2">
        <TileDaGrade
          rotulo="Distribuição"
          icone={Truck}
          href="#distribuicao"
          pendencias={{ quantidade: 7, situacao: 'a_fazer' }}
        />
        <TileDaGrade rotulo="Batida" icone={CookingPot} href="#batida" />
        <TileDaGrade rotulo="Estoque" icone={Package} href="#estoque" />
      </div>
      <div className="flex gap-2">
        <TileDaGrade rotulo="Rebanho" icone={UsersRound} href="#rebanho" />
        <TileDaGrade rotulo="Pasto" icone={Sprout} href="#pasto" />
        <TileDaGrade rotulo="Sanitário" icone={Syringe} href="#sanitario" />
      </div>
      <div className="flex gap-2">
        <TileDaGrade rotulo="Tratos" icone={Tractor} href="#tratos" />
        <TileDaGrade
          rotulo="Ações"
          icone={ListChecks}
          href="#acoes"
          pendencias={{ quantidade: 2, situacao: 'atrasado' }}
        />
        <TileDaGrade rotulo="POP" icone={BookOpen} href="#pop" indisponivel="só online" />
      </div>
      <span className="text-xs leading-4 text-muted-foreground">
        Linha 1: padrão + pendências (âmbar = a fazer, vermelho = atrasado). Linha 3: indisponível offline.
      </span>
    </div>
  );
}

const meta = {
  title: '08 · Componentes · Campo/Grade de módulos e botão grande/Grade de módulos (T-500)',
  component: GradeDeModulos,
  parameters: { pseudo: { active: ['[href="#rebanho"]'], focusVisible: ['[href="#pasto"]'] } },
} satisfies Meta<typeof GradeDeModulos>;

export default meta;

type Historia = StoryObj<typeof meta>;

export const Claro: Historia = { globals: { tema: 'claro' } };

export const Escuro: Historia = { globals: { tema: 'escuro' } };
