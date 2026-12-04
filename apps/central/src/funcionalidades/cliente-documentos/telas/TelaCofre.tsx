import { CabecalhoDaAba, MolduraDaAba } from '../../cliente/index.ts';
import { Indisponivel } from '../../comum';

export const prancheta = 'T-271' as const;

export function TelaCofre() {
  return (
    <MolduraDaAba>
      <CabecalhoDaAba
        sobretitulo="T-271"
        titulo="Cofre de documentos"
        descricao="Documentos da fazenda com validade e vínculo com eventos."
      />
      <Indisponivel motivo="Aguarda decisão do dono (pergunta 6 do doc): criar tabela e bucket privado para licenças, CAR, GTA e laudos." />
    </MolduraDaAba>
  );
}
