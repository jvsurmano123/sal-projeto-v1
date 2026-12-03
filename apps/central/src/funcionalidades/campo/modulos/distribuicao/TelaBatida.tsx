import { CookingPot } from 'lucide-react';
import { useState } from 'react';
import { EstadoDoCampo } from '../../componentes/EstadoDoCampo.tsx';
import { TelaDoCampo } from '../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { opcoesDeBatida } from './apoio/calculosDaBatida.ts';
import { FormularioDaBatida } from './FormularioDaBatida.tsx';

export const prancheta = 'T-520' as const;

export function TelaBatida() {
  const { campo, diaDoLancamento, nomeDaFazenda } = useFazendaNoCampo();
  const [escolhido, setEscolhido] = useState('');
  const opcoes = opcoesDeBatida(campo.foto, diaDoLancamento);
  const opcao = opcoes.find(({ suplemento }) => suplemento.id === escolhido) ?? opcoes[0];
  if (opcao === undefined) {
    return (
      <TelaDoCampo titulo="Batida" subtitulo={nomeDaFazenda}>
        <EstadoDoCampo icone={CookingPot} titulo="Nenhum suplemento com fórmula" tom="aviso">
          Para registrar uma batida, o consultor precisa publicar a fórmula do suplemento.
        </EstadoDoCampo>
      </TelaDoCampo>
    );
  }
  return (
    <FormularioDaBatida key={opcao.suplemento.id} opcao={opcao} opcoes={opcoes} aoTrocarSuplemento={setEscolhido} />
  );
}
