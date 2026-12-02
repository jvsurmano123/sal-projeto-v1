# Registro de funções `SECURITY DEFINER`

Toda função `SECURITY DEFINER` dos schemas da Central tem uma linha aqui (ENG-078): ela roda com os direitos de quem a criou, por isso é exceção. Cada uma usa `SET search_path = ''` e nomes qualificados por schema. O motivo fica aqui e no PR, nunca em comentário na função (ENG-199).

| Função | Motivo | Decisão | PR |
| --- | --- | --- | --- |
| `central.gerar_codigos_de_reserva()` | Grava os 8 códigos de reserva (só o resumo bcrypt) em `seguranca.codigo_de_reserva`, schema fora da API que nenhum papel lê. Só roda com sessão `aal2` (código do app autenticador confirmado) e devolve os códigos uma única vez. | D-740 · T-004 | #346 |
| `central.usar_codigo_de_reserva(text)` | Confere o código contra os resumos da própria pessoa (`auth.uid()`), marca o código como usado e apaga os fatores em `auth.mfa_factors` dela, para ligar outro app autenticador. Sem os direitos do dono, o papel `authenticated` não lê a tabela nem mexe em `auth`. | D-740 · T-004 | #346 |
