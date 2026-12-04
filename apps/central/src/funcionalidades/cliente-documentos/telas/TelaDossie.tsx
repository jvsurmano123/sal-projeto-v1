import { CabecalhoDaAba, MolduraDaAba } from '../../cliente/index.ts';
import { Indisponivel } from '../../comum';

export const prancheta = 'T-272' as const;

export function TelaDossie() {
  return (
    <MolduraDaAba>
      <CabecalhoDaAba
        sobretitulo="T-272"
        titulo="Dossiê de crédito"
        descricao="PDF para o banco ou a cooperativa, com os números da fazenda e os documentos do cofre."
      />
      <Indisponivel motivo="Aguarda decisão do dono (pergunta 7 do doc): definir as seções obrigatórias e a geração do PDF no servidor." />
    </MolduraDaAba>
  );
}
