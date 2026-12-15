import { CabecalhoDaAba, MolduraDaAba } from '../../cliente/index.ts';
import { LancadoPelaFazenda } from '../componentes/LancadoPelaFazenda.tsx';

export const prancheta = 'T-214' as const;

export function TelaLotesEmMassa() {
  return (
    <MolduraDaAba>
      <CabecalhoDaAba
        sobretitulo="T-214"
        titulo="Cadastro de lotes em massa"
        descricao="Vários lotes de uma vez, com prévia antes de gravar, lançados pela fazenda."
      />
      <LancadoPelaFazenda acao="O cadastro de lotes em massa não é feito por esta tela." />
    </MolduraDaAba>
  );
}
