import { CabecalhoDaAba, MolduraDaAba } from '../../cliente/index.ts';
import { Indisponivel } from '../../comum';

export const prancheta = 'T-214' as const;

export function TelaLotesEmMassa() {
  return (
    <MolduraDaAba>
      <CabecalhoDaAba
        sobretitulo="T-214"
        titulo="Cadastro de lotes em massa"
        descricao="Importar várias linhas de uma vez, com prévia antes de gravar."
      />
      <Indisponivel motivo="O cadastro de lotes em massa ainda não grava no banco. Nada é simulado." />
    </MolduraDaAba>
  );
}
