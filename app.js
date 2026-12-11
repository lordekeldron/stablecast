"use strict";

const POLYGON_CHAIN_ID = "0x89";
const POLYGON_CHAIN = {
  chainId: POLYGON_CHAIN_ID,
  chainName: "Polygon",
  nativeCurrency: { name: "POL", symbol: "POL", decimals: 18 },
  rpcUrls: ["https://polygon-rpc.com"],
  blockExplorerUrls: ["https://polygonscan.com"]
};
const TOKENS = {
  USDC: { address: "0x3c499c542cef5e3811e1192ce70d8cc03d5c3359", decimals: 6 },
  USDT: { address: "0xc2132d05d31c914a87c6611c10748aeb04b58e8f", decimals: 6 }
};
const WALLET_KEY = "stablecast:creator-wallet";
const ALERT_CHANNEL = "stablecast:donation-alerts";

const walletButton = document.querySelector("#wallet-button");
const walletLabel = document.querySelector("#wallet-label");
const donationForm = document.querySelector("#donation-form");
const donateButton = document.querySelector("#donate-button");
const donateLabel = document.querySelector("#donate-label");
const customAmount = document.querySelector("#custom-amount");
const tokenSelect = document.querySelector("#token-select");
const donationMessage = document.querySelector("#donation-message");
const recipientWarning = document.querySelector("#recipient-warning");
const settingsDialog = document.querySelector("#settings-dialog");
const dialogBackdrop = document.querySelector("#dialog-backdrop");
const settingsWallet = document.querySelector("#creator-wallet");
const settingsError = document.querySelector("#settings-error");
const toast = document.querySelector("#toast");
const chatMessages = document.querySelector("#chat-messages");

let connectedAccount = null;
let selectedAmount = 5;
let toastTimer;
let alertChannel = null;

try {
  if ("BroadcastChannel" in window) {
    alertChannel = new BroadcastChannel(ALERT_CHANNEL);
    alertChannel.addEventListener("message", ({ data }) => {
      if (data?.type === "confirmed-donation") showDonationAlert(data);
    });
  }
} catch (error) {
  console.warn("Os alertas entre abas não estão disponíveis neste navegador.", error);
}

function getCreatorWallet() {
  return localStorage.getItem(WALLET_KEY) || "";
}

function isValidAddress(address) {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 3800);
}

function getAmount() {
  const custom = customAmount.value.trim();
  return custom ? Number(custom) : selectedAmount;
}

function updateDonationButton() {
  const amount = getAmount();
  const validAmount = Number.isFinite(amount) && amount > 0 && amount <= 1_000_000;
  const token = tokenSelect.value;
  donateLabel.textContent = validAmount
    ? `Apoiar com $${amount.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} ${token}`
    : `Apoiar com ${token}`;
  recipientWarning.classList.toggle("visible", !isValidAddress(getCreatorWallet()));
  donateButton.disabled = !validAmount;
}

function openSettings() {
  settingsWallet.value = getCreatorWallet();
  settingsError.textContent = "";
  dialogBackdrop.classList.add("show");
  settingsDialog.showModal();
  settingsWallet.focus();
}

function closeSettings() {
  if (settingsDialog.open) settingsDialog.close();
  dialogBackdrop.classList.remove("show");
}

function formatAmount(amount) {
  return Number(amount).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function showDonationAlert(donation) {
  const anonymous = Boolean(donation.anonymous);
  const donorName = anonymous ? "alguém" : (donation.name || "alguém");
  document.querySelector("#alert-name").textContent = `${donorName} apoiou a live!`;
  document.querySelector("#alert-amount").textContent = `+ ${formatAmount(donation.amount)} ${donation.token}`;
  const alert = document.querySelector("#native-alert");
  alert.classList.remove("show");
  void alert.offsetWidth;
  alert.classList.add("show");
  clearTimeout(showDonationAlert.timer);
  showDonationAlert.timer = setTimeout(() => alert.classList.remove("show"), 6000);
  addDonationToFeed(donation);
}

function addDonationToFeed(donation) {
  const item = document.createElement("div");
  item.className = "donation-item";
  const avatar = document.createElement("span");
  avatar.className = "donor-avatar donor-mint";
  avatar.textContent = donation.anonymous ? "?" : (donation.name || "A").slice(0, 1).toUpperCase();
  const copy = document.createElement("div");
  copy.className = "donor-copy";
  const name = document.createElement("strong");
  name.textContent = donation.anonymous ? "Apoiador anônimo" : (donation.name || "Apoiador");
  const message = document.createElement("span");
  message.textContent = donation.message || "Apoio enviado 💜";
  copy.append(name, message);
  const amount = document.createElement("span");
  amount.className = "donor-amount";
  amount.append(document.createTextNode(`+$${formatAmount(donation.amount)} `));
  const token = document.createElement("small");
  token.textContent = donation.token;
  amount.append(token);
  item.append(avatar, copy, amount);
  document.querySelector("#donation-feed").prepend(item);
}

function encodeTransfer(recipient, amount, decimals) {
  const [whole, fraction = ""] = amount.toString().split(".");
  const units = BigInt(whole) * (10n ** BigInt(decimals))
    + BigInt((fraction + "0".repeat(decimals)).slice(0, decimals));
  const addressWord = recipient.slice(2).toLowerCase().padStart(64, "0");
  const amountWord = units.toString(16).padStart(64, "0");
  return `0xa9059cbb${addressWord}${amountWord}`;
}

async function switchToPolygon(provider) {
  const chainId = await provider.request({ method: "eth_chainId" });
  if (chainId === POLYGON_CHAIN_ID) return;
  try {
    await provider.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: POLYGON_CHAIN_ID }]
    });
  } catch (error) {
    if (error.code !== 4902) throw error;
    await provider.request({ method: "wallet_addEthereumChain", params: [POLYGON_CHAIN] });
  }
}

function waitForReceipt(provider, transactionHash) {
  return new Promise((resolve, reject) => {
    const startedAt = Date.now();
    const poll = async () => {
      try {
        const receipt = await provider.request({
          method: "eth_getTransactionReceipt",
          params: [transactionHash]
        });
        if (receipt) {
          if (receipt.status !== "0x1") {
            reject(new Error("A transação foi revertida na Polygon."));
            return;
          }
          resolve(receipt);
          return;
        }
        if (Date.now() - startedAt > 180_000) {
          reject(new Error("A confirmação está demorando. Consulte o hash no PolygonScan."));
          return;
        }
        setTimeout(poll, 2500);
      } catch (error) {
        reject(error);
      }
    };
    poll();
  });
}

function displayError(error) {
  if (error.code === 4001) return "Transação cancelada na carteira.";
  if (error.code === -32002) return "Há uma solicitação pendente na sua carteira.";
  return error.message || "Não foi possível concluir o apoio. Tente novamente.";
}

async function connectWallet() {
  if (!window.ethereum) {
    showToast("Instale uma carteira compatível com Ethereum, como MetaMask.");
    return;
  }
  const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
  if (!accounts.length) throw new Error("Nenhuma conta foi autorizada.");
  connectedAccount = accounts[0];
  walletLabel.textContent = `${connectedAccount.slice(0, 6)}…${connectedAccount.slice(-4)}`;
  walletButton.classList.add("connected");
}

walletButton.addEventListener("click", async () => {
  try {
    await connectWallet();
    showToast("Carteira conectada.");
  } catch (error) {
    showToast(displayError(error));
  }
});

if (window.ethereum?.on) {
  window.ethereum.on("accountsChanged", (accounts) => {
    connectedAccount = accounts[0] || null;
    walletLabel.textContent = connectedAccount
      ? `${connectedAccount.slice(0, 6)}…${connectedAccount.slice(-4)}`
      : "Conectar carteira";
    walletButton.classList.toggle("connected", Boolean(connectedAccount));
  });
}

document.querySelectorAll(".amount-option").forEach((button) => {
  button.addEventListener("click", () => {
    selectedAmount = Number(button.dataset.amount);
    customAmount.value = "";
    document.querySelectorAll(".amount-option").forEach((option) => {
      option.classList.toggle("active", option === button);
    });
    updateDonationButton();
  });
});
customAmount.addEventListener("input", () => {
  document.querySelectorAll(".amount-option").forEach((option) => option.classList.remove("active"));
  updateDonationButton();
});
tokenSelect.addEventListener("change", () => {
  document.querySelector(".token-symbol").textContent = tokenSelect.value === "USDC" ? "＄" : "₮";
  document.querySelector(".token-symbol").classList.toggle("usdc-symbol", tokenSelect.value === "USDC");
  updateDonationButton();
});
donationMessage.addEventListener("input", () => {
  document.querySelector("#message-count").textContent = `${donationMessage.value.length}/140`;
});

donationForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const amount = getAmount();
  const recipient = getCreatorWallet();
  const tokenName = tokenSelect.value;
  if (!isValidAddress(recipient)) {
    openSettings();
    settingsError.textContent = "Configure um endereço de carteira Polygon válido antes de receber apoios.";
    return;
  }
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000 || !/^\d+(\.\d{1,2})?$/.test(String(amount))) {
    showToast("Informe um valor válido, com até duas casas decimais.");
    return;
  }
  if (!window.ethereum) {
    showToast("Conecte uma carteira compatível com Polygon para enviar o apoio.");
    return;
  }

  donateButton.disabled = true;
  donateLabel.textContent = "Conecte sua carteira…";
  try {
    if (!connectedAccount) await connectWallet();
    await switchToPolygon(window.ethereum);
    const currentAccounts = await window.ethereum.request({ method: "eth_accounts" });
    if (!currentAccounts.includes(connectedAccount)) {
      connectedAccount = null;
      await connectWallet();
    }

    donateLabel.textContent = "Confirme na sua carteira…";
    const token = TOKENS[tokenName];
    const transactionHash = await window.ethereum.request({
      method: "eth_sendTransaction",
      params: [{
        from: connectedAccount,
        to: token.address,
        value: "0x0",
        data: encodeTransfer(recipient, amount, token.decimals)
      }]
    });
    donateLabel.textContent = "Aguardando confirmação…";
    showToast(`Transação enviada: ${transactionHash.slice(0, 10)}…`);
    await waitForReceipt(window.ethereum, transactionHash);

    const donation = {
      amount,
      token: tokenName,
      message: donationMessage.value.trim(),
      anonymous: document.querySelector("#anonymous").checked,
      name: `${connectedAccount.slice(0, 6)}…${connectedAccount.slice(-4)}`,
      transactionHash
    };
    showDonationAlert(donation);
    if (alertChannel) alertChannel.postMessage({ type: "confirmed-donation", ...donation });
    showToast(`Apoio de $${formatAmount(amount)} ${tokenName} confirmado na Polygon!`);
    donationMessage.value = "";
    document.querySelector("#message-count").textContent = "0/140";
  } catch (error) {
    showToast(displayError(error));
  } finally {
    updateDonationButton();
  }
});

document.querySelector("#streamer-mode").addEventListener("click", openSettings);
document.querySelector("#save-settings").addEventListener("click", () => {
  const address = settingsWallet.value.trim();
  if (!isValidAddress(address)) {
    settingsError.textContent = "Insira um endereço EVM válido (42 caracteres, começando com 0x).";
    settingsWallet.focus();
    return;
  }
  localStorage.setItem(WALLET_KEY, address);
  closeSettings();
  updateDonationButton();
  showToast("Carteira de recebimento salva neste navegador.");
});
settingsDialog.addEventListener("close", () => dialogBackdrop.classList.remove("show"));
dialogBackdrop.addEventListener("click", closeSettings);

document.querySelector("#chat-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = document.querySelector("#chat-input");
  const text = input.value.trim();
  if (!text) return;
  const message = document.createElement("p");
  const time = document.createElement("span");
  time.className = "chat-time";
  time.textContent = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" }).format(new Date());
  const name = document.createElement("strong");
  name.className = "chat-purple";
  name.textContent = connectedAccount ? `${connectedAccount.slice(0, 6)}…` : "você";
  message.append(time, name, document.createTextNode(text));
  chatMessages.append(message);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  input.value = "";
});

document.querySelector("#follow-button").addEventListener("click", (event) => {
  const button = event.currentTarget;
  const following = button.dataset.following !== "true";
  button.dataset.following = String(following);
  button.innerHTML = following ? "✓ Seguindo" : "<span>+</span> Seguir";
  showToast(following ? "Você está seguindo @lia.codes." : "Você deixou de seguir @lia.codes.");
});

document.querySelector("#sound-button").addEventListener("click", () => {
  showToast("Esta transmissão demonstrativa não possui áudio.");
});
document.querySelector("#fullscreen-button").addEventListener("click", async () => {
  const frame = document.querySelector(".video-frame");
  try {
    if (!document.fullscreenElement) await frame.requestFullscreen();
    else await document.exitFullscreen();
  } catch (error) {
    showToast(`Não foi possível abrir tela cheia: ${error.message}`);
  }
});
document.querySelector("#mobile-menu").addEventListener("click", () => {
  document.querySelector("#sidebar").classList.toggle("mobile-open");
});
document.querySelector(".explore-button").addEventListener("click", () => {
  showToast("Você está vendo uma transmissão ao vivo.");
});
document.querySelector(".all-donations").addEventListener("click", () => {
  showToast("Os apoios confirmados nesta sessão aparecem aqui.");
});
document.querySelector(".notification-button").addEventListener("click", () => {
  showToast("As notificações de apoio aparecem sobre a transmissão.");
});
document.querySelector(".tiny-add").addEventListener("click", openSettings);

if (window.ethereum?.selectedAddress) {
  connectedAccount = window.ethereum.selectedAddress;
  walletLabel.textContent = `${connectedAccount.slice(0, 6)}…${connectedAccount.slice(-4)}`;
  walletButton.classList.add("connected");
}
updateDonationButton();
