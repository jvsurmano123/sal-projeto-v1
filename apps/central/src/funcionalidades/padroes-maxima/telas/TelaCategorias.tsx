import { MolduraDaPagina } from '../../casca';
import { Indisponivel } from '../../comum';

export const prancheta = 'T-601' as const;

export function TelaCategorias() {
  return (
    <MolduraDaPagina>
      <h1 className="font-display text-titulo-1 font-semibold text-foreground">Categorias animais</h1>
      <Indisponivel motivo="Aguarda decisão do dono (pergunta 8 do doc): publicar uma nova versão do padrão de categorias sem quebrar os vínculos da v1." />
    </MolduraDaPagina>
  );
}
