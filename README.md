# Stablecast

Uma interface inicial, em português, para lives com apoio direto em stablecoins e alertas nativos.

## Executar

Sirva a pasta por HTTP (carteiras no navegador não funcionam em todos os contextos `file://`):

```sh
python3 -m http.server 4173
```

Abra `http://localhost:4173`. Para testar o recebimento, selecione **Modo streamer** e salve um endereço EVM controlado por você. Conecte uma carteira compatível, mantenha POL para a taxa da rede e envie USDC ou USDT pela Polygon. A transferência vai diretamente para o endereço configurado; Stablecast não recebe nem custodia os fundos.

## Escopo desta versão

- O envio usa uma transação ERC-20 real na Polygon. Confira endereço, moeda e rede na carteira antes de aprovar. O contrato USDC configurado é o USDC nativo da Polygon; o USDT usa o contrato Polygon correspondente.
- O alerta é exibido após confirmação da transação. A configuração da carteira e o chat são locais a este navegador; o `BroadcastChannel` permite alertas em outras abas da mesma origem/dispositivo.
- A tela de vídeo é demonstrativa. Esta versão não oferece transmissão de vídeo entre usuários, contas, chat remoto ou alertas sincronizados pela internet; isso exige serviços de backend e sinalização/retransmissão.
- Não é um produto pronto para produção: ainda faltam autenticação, persistência de canais, verificação independente dos eventos onchain e infraestrutura de transmissão em tempo real.
