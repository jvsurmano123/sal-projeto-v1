import { CabecalhoDaAba, MolduraDaAba } from '../../cliente/index.ts';
import { Indisponivel } from '../../comum';

export const prancheta = 'T-273' as const;

export function TelaRetrospectiva() {
  return (
    <MolduraDaAba>
      <CabecalhoDaAba
        sobretitulo="T-273"
        titulo="Retrospectiva anual"
        descricao="Rascunho automático a partir dos dados da fazenda."
      />
      <Indisponivel motivo="Aguarda decisão do dono (pergunta 7 do doc): definir o rascunho automático e a geração do PDF no servidor." />
    </MolduraDaAba>
  );
}
