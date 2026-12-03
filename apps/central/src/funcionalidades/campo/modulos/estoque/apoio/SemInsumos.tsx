import { Package } from 'lucide-react';
import { EstadoDoCampo } from '../../../componentes/EstadoDoCampo.tsx';
import { TelaDoCampo } from '../../../componentes/TelaDoCampo.tsx';

export function SemInsumos({ titulo }: { readonly titulo: string }) {
  return (
    <TelaDoCampo titulo={titulo}>
      <EstadoDoCampo icone={Package} titulo="Nenhum insumo cadastrado" tom="aviso">
        O consultor precisa cadastrar os insumos da fazenda antes de lançar no estoque.
      </EstadoDoCampo>
    </TelaDoCampo>
  );
}
