const CONFIG = {
  flagfall: 6.30,
  rate1PerKm: 3.85,
  rate2PerKm: 4.62,
  waitingPerHour: 48.51,
  baggagePerUnit: 3.85,
  discountThreshold: 20.80,
  discountRate: 0.20,
};

const form = document.querySelector("#fare-form");
const statusMessage = document.querySelector("#status");
const keyInput = document.querySelector("#maps-key");
const result = {
  gross: document.querySelector("#gross-total"),
  discount: document.querySelector("#discount-value"),
  total: document.querySelector("#final-total"),
  method: document.querySelector("#discount-method"),
  summary: document.querySelector("#route-summary"),
  mapFrame: document.querySelector("#map-frame"),
};
const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
let directionsService;
let directionsRenderer;
let mapsLoading;
let pendingRoute;

setCurrentLocalDateTime();
document.querySelector("#save-key").addEventListener("click", saveMapsKey);
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;

  const key = keyInput.value.trim() || sessionStorage.getItem("taxi-usina-maps-key");
  if (!key) {
    document.querySelector("#key-details").open = true;
    keyInput.focus();
    setStatus("Adicione uma chave do Google Maps para calcular a rota.", true);
    return;
  }

  pendingRoute = collectRouteInputs();
  setStatus("Calculando a rota pelo Google Maps…");
  try {
    await loadGoogleMaps(key);
    calculateRoute(pendingRoute);
  } catch (error) {
    setStatus(error.message || "Não foi possível carregar o Google Maps. Confira a chave e as APIs habilitadas.", true);
  }
});

function collectRouteInputs() {
  return {
    origin: document.querySelector("#origin").value.trim(),
    destination: document.querySelector("#destination").value.trim(),
    departure: new Date(document.querySelector("#departure").value),
    holiday: document.querySelector("#holiday").checked,
    tariffChoice: document.querySelector("#tariff").value,
    waitingMinutes: Math.max(0, Number(document.querySelector("#waiting").value) || 0),
    baggageCount: Math.max(0, Number(document.querySelector("#baggage").value) || 0),
    payment: document.querySelector("#payment").value,
  };
}

function saveMapsKey() {
  const key = keyInput.value.trim();
  if (!key) {
    setStatus("Digite uma chave de API válida do Google Maps.", true);
    keyInput.focus();
    return;
  }
  sessionStorage.setItem("taxi-usina-maps-key", key);
  setStatus("Chave salva nesta sessão. Agora informe origem e destino e calcule a corrida.");
  document.querySelector("#key-details").open = false;
}

function loadGoogleMaps(key) {
  if (window.google?.maps?.DirectionsService) return Promise.resolve();
  if (mapsLoading) return mapsLoading;

  mapsLoading = new Promise((resolve, reject) => {
    window.initTaxiUsinaMaps = () => resolve();
    window.gm_authFailure = () => reject(new Error("O Google Maps recusou a chave. Verifique as restrições e as APIs habilitadas."));
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&callback=initTaxiUsinaMaps&v=weekly`;
    script.async = true;
    script.onerror = () => reject(new Error("Falha ao carregar o Google Maps. Verifique sua conexão e a chave de API."));
    document.head.append(script);
  }).then(() => {
    directionsService = new google.maps.DirectionsService();
    directionsRenderer = new google.maps.DirectionsRenderer({ suppressMarkers: false });
    const map = new google.maps.Map(document.querySelector("#map"), {
      center: { lat: -22.9068, lng: -43.1729 },
      zoom: 12,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: true,
    });
    directionsRenderer.setMap(map);
  });
  return mapsLoading;
}

function calculateRoute(input) {
  directionsService.route({
    origin: input.origin,
    destination: input.destination,
    travelMode: google.maps.TravelMode.DRIVING,
    provideRouteAlternatives: false,
    region: "BR",
  }, (response, status) => {
    if (status !== "OK" || !response?.routes?.[0]?.legs?.[0]) {
      setStatus(routeErrorMessage(status), true);
      return;
    }
    directionsRenderer.setDirections(response);
    renderEstimate(input, response.routes[0].legs[0]);
    setStatus("Rota calculada. Confira a estimativa e os detalhes abaixo.");
    result.mapFrame.hidden = false;
    result.mapFrame.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });
}

function renderEstimate(input, leg) {
  const distanceKm = leg.distance.value / 1000;
  const durationMinutes = Math.ceil(leg.duration.value / 60);
  const selectedTariff = getTariff(input);
  const ratePerKm = selectedTariff === "1" ? CONFIG.rate1PerKm : CONFIG.rate2PerKm;
  const waitingCost = input.waitingMinutes * CONFIG.waitingPerHour / 60;
  const baggageCost = input.baggageCount * CONFIG.baggagePerUnit;
  const gross = CONFIG.flagfall + distanceKm * ratePerKm + waitingCost + baggageCost;
  const discountEligible = input.payment !== "other" && gross >= CONFIG.discountThreshold;
  const discount = discountEligible ? gross * CONFIG.discountRate : 0;
  const total = gross - discount;

  result.gross.textContent = money.format(gross);
  result.discount.textContent = discount > 0 ? `− ${money.format(discount)}` : money.format(0);
  result.total.textContent = money.format(total);
  result.method.textContent = input.payment === "other"
    ? "(indisponível para esta forma de pagamento)"
    : `(Pix ou dinheiro; a partir de ${money.format(CONFIG.discountThreshold)})`;
  result.summary.replaceChildren(
    summaryLine("Percurso", `${distanceKm.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} km · cerca de ${durationMinutes} min`),
    summaryLine(`Bandeira ${selectedTariff}`, `${money.format(ratePerKm)}/km`),
    summaryLine("Bandeirada", money.format(CONFIG.flagfall)),
    ...(input.waitingMinutes ? [summaryLine(`Espera (${input.waitingMinutes} min)`, money.format(waitingCost))] : []),
    ...(input.baggageCount ? [summaryLine(`Bagagens (${input.baggageCount})`, money.format(baggageCost))] : []),
  );
  result.summary.hidden = false;
}

function getTariff(input) {
  if (input.tariffChoice !== "auto") return input.tariffChoice;
  const day = input.departure.getDay();
  const hour = input.departure.getHours();
  const isTariff2 = input.holiday || day === 0 || hour < 6 || hour >= 21;
  return isTariff2 ? "2" : "1";
}

function summaryLine(label, value) {
  const row = document.createElement("div");
  row.className = "summary-line";
  const left = document.createElement("span");
  left.textContent = label;
  const right = document.createElement("strong");
  right.textContent = value;
  row.append(left, right);
  return row;
}

function routeErrorMessage(status) {
  const messages = {
    ZERO_RESULTS: "O Google Maps não encontrou uma rota entre esses endereços. Confira e tente novamente.",
    REQUEST_DENIED: "A solicitação foi recusada. Verifique se a Directions API está habilitada e se a chave tem as restrições corretas.",
    OVER_QUERY_LIMIT: "A cota do Google Maps foi excedida. Tente novamente mais tarde ou confira o faturamento.",
    INVALID_REQUEST: "Informe endereços de origem e destino válidos.",
  };
  return messages[status] || `Não foi possível calcular a rota (Google Maps: ${status}).`;
}

function setStatus(message, isError = false) {
  statusMessage.textContent = message;
  statusMessage.classList.toggle("error", isError);
}

function setCurrentLocalDateTime() {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  document.querySelector("#departure").value = now.toISOString().slice(0, 16);
}
