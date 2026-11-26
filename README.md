# Táxi Usina — Simulador de Corridas

Simulador web responsivo inspirado no material visual enviado. Calcula uma estimativa de corrida do táxi convencional no Rio de Janeiro usando a rota de carro informada pelo Google Maps.

## Executar

Abra `index.html` em um navegador moderno. Não há servidor ou compilação necessários. Para calcular rotas, configure uma chave do Google Maps no painel **Configurar Google Maps**; a chave fica no `sessionStorage` da aba e não é gravada nos arquivos do projeto.

## Configurar Google Maps

1. No [Google Cloud Console](https://console.cloud.google.com/), crie ou selecione um projeto e configure faturamento.
2. Habilite **Maps JavaScript API** e **Directions API** no projeto.
3. Crie uma chave de API e aplique restrições de aplicação por HTTP referrer para o domínio onde o simulador será publicado. Restrinja também a chave às APIs necessárias.
4. Publique o site em um domínio/servidor HTTP. Abra o simulador, expanda **Configurar Google Maps**, cole a chave e clique em **Usar chave**.

A chave usada no navegador é visível para visitantes tecnicamente experientes. Proteja-a com restrições de domínio, API e cotas; nunca publique uma chave sem restrições. Em produção, um backend com proxy de rotas pode ser preferível.

## Regras de tarifa implementadas

Valores informados para o táxi convencional do município do Rio de Janeiro, vigentes a partir de 2 de janeiro de 2026:

- Bandeirada: R$ 6,30.
- Bandeira 1: R$ 3,85 por km.
- Bandeira 2: R$ 4,62 por km.
- Espera: R$ 48,51 por hora, calculada proporcionalmente por minuto.
- Bagagem: R$ 3,85 por unidade, somente quando tiver pelo menos 60 × 30 cm e for manuseada pelo motorista.
- Desconto configurado: 20% quando o total sem desconto for de pelo menos R$ 20,80 e o pagamento for em dinheiro ou Pix. O limite e o percentual foram interpretados a partir da informação e da referência visual fornecidas; confirme se essa regra corresponde à tabela oficial pretendida.
- Tarifa automática: Bandeira 2 aos domingos, feriados marcados pelo usuário e entre 21h e 6h; nos demais horários, Bandeira 1. É possível selecionar a bandeira manualmente. A lista de feriados não é consultada automaticamente.
- Não há adicional de aclive/declive nem cobrança extra por animais.

O cálculo usa a distância da rota sugerida pelo Google Maps e é apenas uma estimativa: não substitui taxímetro, regras municipais, tarifas adicionais regulamentadas ou o valor final da corrida.

## Arquivos

- `index.html`: interface e campos da corrida.
- `styles.css`: layout responsivo inspirado na referência.
- `app.js`: integração com Google Maps Directions e cálculo do valor.
