const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const donationModal = $("#donation-modal");
const studioModal = $("#studio-modal");
const toast = $("#toast");
let toastTimer;
let alertTimer;
let donationTotal = 128.5;
let goalRaised = 170;

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
}

function openModal(modal) {
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  const firstInput = $("input, button, textarea", modal);
  firstInput?.focus();
}

function closeModal(modal) {
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
  if (!$(".modal-backdrop.open")) document.body.style.overflow = "";
}

function showDonationAlert(name, amount, note) {
  if (!$("#alert-toggle").classList.contains("enabled")) return;
  const minimum = Number($("#alert-threshold").value);
  if (amount < minimum) return;
  $("#alert-message").textContent = `${name} enviou ${amount.toFixed(2)} USDC`;
  $("#alert-note").textContent = note ? `“${note}”` : "“valeu pelo apoio!”";
  $("#alert-overlay").classList.add("show");
  clearTimeout(alertTimer);
  alertTimer = setTimeout(() => $("#alert-overlay").classList.remove("show"), 6000);
}

function addChatMessage(content, className = "chat-message") {
  const message = document.createElement("div");
  message.className = className;
  message.textContent = content;
  $("#chat-messages").append(message);
  $("#chat-messages").scrollTop = $("#chat-messages").scrollHeight;
}

$("#open-donation").addEventListener("click", () => openModal(donationModal));
$("#open-studio").addEventListener("click", () => openModal(studioModal));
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
    $("#donation-amount").value = button.dataset.amount;
    $$(".preset-button").forEach((preset) => preset.classList.remove("active"));
    button.classList.add("active");
    updateDonationAmount();
  });
});
$(".custom-preset").addEventListener("click", () => {
  $("#donation-amount").focus();
  $("#donation-amount").select();
  $$(".preset-button").forEach((preset) => preset.classList.remove("active"));
});

function updateDonationAmount() {
  const amount = Number($("#donation-amount").value);
  $("#submit-amount").textContent = Number.isFinite(amount) && amount > 0 ? amount.toFixed(2).replace(/\.00$/, "") : "—";
}
$("#donation-amount").addEventListener("input", updateDonationAmount);

$("#donation-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const amount = Number($("#donation-amount").value);
  if (!Number.isFinite(amount) || amount < 0.1 || amount > 10000) {
    showToast("Escolha um valor entre 0,1 e 10.000 USDC.");
    return;
  }

  const note = $("#donation-note").value.trim();
  donationTotal += amount;
  goalRaised += amount;
  $("#total-donations").textContent = `${donationTotal.toFixed(2)} USDC`;
  const goal = Math.min(100, Math.round((goalRaised / Number($("#goal-target-input").value || 250)) * 100));
  $("#goal-percent").textContent = `${goal}%`;
  $("#goal-progress").style.width = `${goal}%`;
  const eventMessage = document.createElement("div");
  eventMessage.className = "chat-event";
  const eventIcon = document.createElement("span");
  eventIcon.textContent = "✳ ";
  const donor = document.createElement("b");
  donor.textContent = "marina.eth";
  const donation = document.createElement("strong");
  donation.textContent = ` apoiou a stream com ${amount.toFixed(2).replace(/\.00$/, "")} USDC`;
  eventMessage.append(eventIcon, donor, donation);
  $("#chat-messages").append(eventMessage);
  $("#chat-messages").scrollTop = $("#chat-messages").scrollHeight;
  showDonationAlert("marina.eth", amount, note);
  closeModal(donationModal);
  $("#donation-note").value = "";
  showToast("Doação demonstrativa registrada! Nenhuma transação foi enviada.");
});

$("#follow-button").addEventListener("click", (event) => {
  const button = event.currentTarget;
  const following = button.classList.toggle("following");
  button.innerHTML = following ? "✓ Seguindo" : "<span>＋</span> Seguir";
  showToast(following ? "Você está seguindo marina.eth." : "Você deixou de seguir marina.eth.");
});

$("#connect-wallet").addEventListener("click", () => showToast("Conexão de carteira estará disponível na versão com integração Web3."));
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
  user.textContent = "marina.eth";
  const colon = document.createElement("span");
  colon.className = "chat-colon";
  colon.textContent = ":";
  const content = document.createTextNode(` ${text}`);
  message.append(user, colon, content);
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
  $("#alert-message").textContent = "pixelpanda enviou 10.00 USDC";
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
  const percent = Math.min(100, Math.round((goalRaised / target) * 100));
  $(".goal-heading span").textContent = `Meta: ${title}`;
  $("#goal-percent").textContent = `${percent}%`;
  $("#goal-progress").style.width = `${percent}%`;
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
  } catch {
    showToast("Tela cheia não está disponível neste navegador.");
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
