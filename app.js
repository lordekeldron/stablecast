"use strict";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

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

const donationModal = $("#donation-modal");
const studioModal = $("#studio-modal");
const toast = $("#toast");
const walletButton = $("#connect-wallet");
const walletLabel = $("#wallet-label");
const donationForm = $("#donation-form");
const donationAmount = $("#donation-amount");
const submitButton = $("#submit-donation");
const submitLabel = $("#submit-label");
const tokenSelect = $("#token-select");
const recipientWarning = $("#recipient-warning");
const settingsWallet = $("#creator-wallet");
const settingsError = $("#settings-error");
let connectedAccount = null;
let toastTimer;
let alertTimer;
let donationTotal = 128.5;
let goalRaised = 170;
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

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 3800);
}

function openModal(modal) {
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  $("input, button, textarea", modal)?.focus();
}

function closeModal(modal) {
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
  if (!$(".modal-backdrop.open")) document.body.style.overflow = "";
}

function isValidAddress(address) {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}

function getCreatorWallet() {
  return localStorage.getItem(WALLET_KEY) || "";
}

function formatAmount(amount) {
  return Number(amount).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function updateDonationAmount() {
  const amount = Number(donationAmount.value);
  const valid = Number.isFinite(amount) && amount >= 0.01 && amount <= 1_000_000;
  const token = tokenSelect.value;
  $("#amount-token-label").textContent = token;
  $("#submit-label").textContent = valid
    ? `Apoiar com $${formatAmount(amount)} ${token}`
    : `Apoiar com ${token}`;
  recipientWarning.classList.toggle("visible", !isValidAddress(getCreatorWallet()));
  submitButton.disabled = !valid;
}

function showDonationAlert(donation) {
  const alertToggle = $("#alert-toggle");
  if (!alertToggle.classList.contains("enabled")) return;
  if (donation.amount < Number($("#alert-threshold").value)) return;

  const donorName = donation.anonymous ? "Apoiador anônimo" : donation.name;
  $("#alert-message").textContent = `${donorName} enviou ${formatAmount(donation.amount)} ${donation.token}`;
  $("#alert-note").textContent = donation.message ? `“${donation.message}”` : "“valeu pelo apoio!”";
  $("#alert-overlay").classList.add("show");
  clearTimeout(alertTimer);
  alertTimer = setTimeout(() => $("#alert-overlay").classList.remove("show"), 6000);
}

function addDonationEvent(donation) {
  const eventMessage = document.createElement("div");
  eventMessage.className = "chat-event";
  const icon = document.createElement("span");
  icon.textContent = "✳ ";
  const donor = document.createElement("b");
  donor.textContent = donation.anonymous ? "Apoiador anônimo" : donation.name;
  const details = document.createElement("strong");
  details.textContent = ` apoiou a stream com $${formatAmount(donation.amount)} ${donation.token}`;
  eventMessage.append(icon, donor, details);
  $("#chat-messages").append(eventMessage);
  $("#chat-messages").scrollTop = $("#chat-messages").scrollHeight;
}

function recordConfirmedDonation(donation) {
  donationTotal += donation.amount;
  goalRaised += donation.amount;
  $("#total-donations").textContent = `${formatAmount(donationTotal)} USD`;
  const target = Number($("#goal-target-input").value || 250);
  const progress = Math.min(100, Math.round((goalRaised / target) * 100));
  $("#goal-percent").textContent = `${progress}%`;
  $("#goal-progress").style.width = `${progress}%`;
  addDonationEvent(donation);
  showDonationAlert(donation);
  alertChannel?.postMessage({ type: "confirmed-donation", ...donation });
}

function encodeTransfer(recipient, amount, decimals) {
  const amountString = String(amount);
  const [whole, fraction = ""] = amountString.split(".");
  const units = BigInt(whole) * (10n ** BigInt(decimals))
    + BigInt((fraction + "0".repeat(decimals)).slice(0, decimals));
  const addressWord = recipient.slice(2).toLowerCase().padStart(64, "0");
  const amountWord = units.toString(16).padStart(64, "0");
  return `0xa9059cbb${addressWord}${amountWord}`;
}

async function switchToPolygon(provider) {
  if (await provider.request({ method: "eth_chainId" }) === POLYGON_CHAIN_ID) return;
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
    throw new Error("Instale uma carteira compatível com Ethereum, como MetaMask.");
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

$("#open-donation").addEventListener("click", () => openModal(donationModal));
$("#open-studio").addEventListener("click", () => {
  settingsWallet.value = getCreatorWallet();
  settingsError.textContent = "";
  openModal(studioModal);
});
$$("[data-close-modal]").forEach((button) => {
  button.addEventListener("click", () => closeModal(button.closest(".modal-backdrop")));
});
$$(".modal-backdrop").forEach((backdrop) => {
  backdrop.addEventListener("click", (event) => {
    if (event.target === backdrop) closeModal(backdrop);
  });
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") $$(".modal-backdrop.open").forEach(closeModal);
});

$$(".preset-button[data-amount]").forEach((button) => {
  button.addEventListener("click", () => {
    donationAmount.value = button.dataset.amount;
    $$(".preset-button").forEach((preset) => preset.classList.remove("active"));
    button.classList.add("active");
    updateDonationAmount();
  });
});
$(".custom-preset").addEventListener("click", () => {
  donationAmount.focus();
  donationAmount.select();
  $$(".preset-button").forEach((preset) => preset.classList.remove("active"));
});
donationAmount.addEventListener("input", updateDonationAmount);
tokenSelect.addEventListener("change", updateDonationAmount);

donationForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!donationForm.reportValidity()) return;

  const amountText = donationAmount.value.trim();
  const amount = Number(amountText);
  const recipient = getCreatorWallet();
  const tokenName = tokenSelect.value;
  if (!/^\d+(\.\d{1,2})?$/.test(amountText) || !Number.isFinite(amount) || amount <= 0 || amount > 1_000_000) {
    showToast("Informe um valor válido, com até duas casas decimais.");
    return;
  }
  if (!isValidAddress(recipient)) {
    closeModal(donationModal);
    $("#open-studio").click();
    settingsError.textContent = "Configure uma carteira Polygon válida antes de receber apoios.";
    return;
  }
  if (!window.ethereum) {
    showToast("Conecte uma carteira compatível com Polygon para enviar o apoio.");
    return;
  }

  submitButton.disabled = true;
  const originalLabel = submitLabel.textContent;
  try {
    if (!connectedAccount) await connectWallet();
    await switchToPolygon(window.ethereum);
    const accounts = await window.ethereum.request({ method: "eth_accounts" });
    if (!accounts.includes(connectedAccount)) {
      connectedAccount = null;
      await connectWallet();
    }

    submitLabel.textContent = "Confirme na sua carteira…";
    const token = TOKENS[tokenName];
    const transactionHash = await window.ethereum.request({
      method: "eth_sendTransaction",
      params: [{
        from: connectedAccount,
        to: token.address,
        value: "0x0",
        data: encodeTransfer(recipient, amountText, token.decimals)
      }]
    });
    submitLabel.textContent = "Aguardando confirmação…";
    showToast(`Transação enviada: ${transactionHash.slice(0, 10)}…`);
    await waitForReceipt(window.ethereum, transactionHash);

    const donation = {
      amount,
      token: tokenName,
      message: $("#donation-note").value.trim(),
      anonymous: $("#anonymous").checked,
      name: `${connectedAccount.slice(0, 6)}…${connectedAccount.slice(-4)}`,
      transactionHash
    };
    recordConfirmedDonation(donation);
    closeModal(donationModal);
    $("#donation-note").value = "";
    showToast(`Apoio de $${formatAmount(amount)} ${tokenName} confirmado na Polygon!`);
  } catch (error) {
    showToast(displayError(error));
  } finally {
    submitLabel.textContent = originalLabel;
    updateDonationAmount();
  }
});

$("#save-settings").addEventListener("click", () => {
  const address = settingsWallet.value.trim();
  if (!isValidAddress(address)) {
    settingsError.textContent = "Insira um endereço EVM válido (42 caracteres, começando com 0x).";
    settingsWallet.focus();
    return;
  }
  localStorage.setItem(WALLET_KEY, address);
  settingsError.textContent = "";
  closeModal(studioModal);
  updateDonationAmount();
  showToast("Carteira de recebimento salva neste navegador.");
});

$("#follow-button").addEventListener("click", (event) => {
  const button = event.currentTarget;
  const following = button.classList.toggle("following");
  button.innerHTML = following ? "✓ Seguindo" : "<span>＋</span> Seguir";
  showToast(following ? "Você está seguindo marina.eth." : "Você deixou de seguir marina.eth.");
});

$("#share-stream").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(window.location.href);
    showToast("Link da transmissão copiado.");
  } catch {
    showToast("Compartilhamento demonstrativo: stablecast/live/marina.eth");
  }
});

$("#send-chat").addEventListener("click", sendChatMessage);
$("#chat-input").addEventListener("keydown", (event) => {
  if (event.key === "Enter") sendChatMessage();
});
function sendChatMessage() {
  const input = $("#chat-input");
  const text = input.value.trim();
  if (!text) return;
  const message = document.createElement("div");
  message.className = "chat-message";
  const user = document.createElement("span");
  user.className = "chat-user green-text";
  user.textContent = connectedAccount ? `${connectedAccount.slice(0, 6)}…` : "visitante";
  const colon = document.createElement("span");
  colon.className = "chat-colon";
  colon.textContent = ":";
  message.append(user, colon, document.createTextNode(` ${text}`));
  $("#chat-messages").append(message);
  $("#chat-messages").scrollTop = $("#chat-messages").scrollHeight;
  input.value = "";
}
$("#emoji-button").addEventListener("click", () => {
  const input = $("#chat-input");
  input.value += " ✨";
  input.focus();
});

$("#alert-toggle").addEventListener("click", (event) => {
  const button = event.currentTarget;
  const enabled = button.classList.toggle("enabled");
  button.setAttribute("aria-checked", String(enabled));
});
$("#preview-alert").addEventListener("click", () => {
  $("#alert-message").textContent = "pixelpanda enviou $10.00 USDC";
  $("#alert-note").textContent = "“essa ideia vai longe!”";
  $("#alert-overlay").classList.add("show");
  clearTimeout(alertTimer);
  alertTimer = setTimeout(() => $("#alert-overlay").classList.remove("show"), 6000);
});

$$(".studio-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    $$(".studio-tab").forEach((item) => item.classList.toggle("active", item === tab));
    $("#alerts-pane").classList.toggle("hidden", tab.dataset.studioTab !== "alerts");
    $("#goal-pane").classList.toggle("hidden", tab.dataset.studioTab !== "goal");
  });
});
$("#save-goal").addEventListener("click", () => {
  const target = Number($("#goal-target-input").value);
  if (!Number.isFinite(target) || target <= 0) {
    showToast("Informe uma meta maior que zero USDC.");
    return;
  }
  const title = $("#goal-title-input").value.trim() || "Meta da live";
  const progress = Math.min(100, Math.round((goalRaised / target) * 100));
  $(".goal-heading span").textContent = `Meta: ${title}`;
  $("#goal-percent").textContent = `${progress}%`;
  $("#goal-progress").style.width = `${progress}%`;
  closeModal(studioModal);
  showToast("Meta da live atualizada.");
});

$("#play-button").addEventListener("click", (event) => {
  const button = event.currentTarget;
  const playing = button.textContent.trim() === "Ⅱ";
  button.textContent = playing ? "▶" : "Ⅱ";
  button.setAttribute("aria-label", playing ? "Retomar transmissão" : "Pausar transmissão");
  showToast(playing ? "Prévia pausada." : "Prévia retomada.");
});
$("#fullscreen-button").addEventListener("click", async () => {
  const frame = $("#video-frame");
  try {
    if (!document.fullscreenElement) await frame.requestFullscreen();
    else await document.exitFullscreen();
  } catch (error) {
    showToast(`Tela cheia não está disponível: ${error.message}`);
  }
});

$$(".category-chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    $$(".category-chip").forEach((item) => item.classList.toggle("selected", item === chip));
  });
});
$$(".side-link[data-view]").forEach((link) => {
  link.addEventListener("click", () => {
    $$(".side-link[data-view]").forEach((item) => item.classList.toggle("active", item === link));
    if (link.dataset.view !== "discover") showToast(`${link.textContent.trim()} estará disponível em breve.`);
  });
});
$("#leaderboard-button").addEventListener("click", () => showToast("A lista de apoiadores será exibida nesta área."));

if (window.ethereum?.selectedAddress) {
  connectedAccount = window.ethereum.selectedAddress;
  walletLabel.textContent = `${connectedAccount.slice(0, 6)}…${connectedAccount.slice(-4)}`;
  walletButton.classList.add("connected");
}
updateDonationAmount();
