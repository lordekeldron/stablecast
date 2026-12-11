# Stablecast

Protótipo responsivo de lives com apoios diretos em stablecoins e alertas nativos para streamers.

## Executar localmente

Sirva esta pasta por HTTP (carteiras no navegador não funcionam em todos os contextos `file://`):

```sh
python3 -m http.server 8000
```

Abra `http://localhost:8000`. Em **Studio do streamer**, configure um endereço EVM Polygon controlado por você. Conecte uma carteira compatível, mantenha POL para pagar a taxa da rede e envie USDC ou USDT pela Polygon. A transferência vai diretamente para a carteira configurada; a Stablecast não recebe nem custodia os fundos.

## O que funciona

- Interface de live com chat local, canais em destaque, player demonstrativo e layout responsivo.
- Envio de USDC nativo ou USDT pela Polygon, usando a carteira Web3 do navegador.
- Alertas após confirmação onchain, controle de alertas no Studio e prévia de alerta.
- Metas de live, seguir streamer, compartilhar e mensagens de chat demonstrativas.

## Escopo e segurança

Confira rede, token, valor e endereço de destino na carteira antes de aprovar. O contrato de USDC configurado é o USDC nativo da Polygon; o USDT usa o contrato Polygon correspondente. O endereço de recebimento e as mensagens de chat ficam neste navegador. O `BroadcastChannel` só compartilha alertas entre abas da mesma origem/dispositivo.

A tela de vídeo é demonstrativa. Transmissão de vídeo, contas, persistência de canais e sincronização remota de chat/alertas exigem backend e infraestrutura em tempo real. Esta versão também não verifica pagamentos por um serviço independente nem é um produto pronto para produção.
