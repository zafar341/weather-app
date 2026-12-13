const state = {
  unit: "c",
  location: { name: "Toshkent", country: "Oʻzbekiston", latitude: 41.3111, longitude: 69.2797 },
  weather: null,
};

const els = {
  cityName: document.querySelector("#cityName"),
  dateLabel: document.querySelector("#dateLabel"),
  temperature: document.querySelector("#temperature"),
  condition: document.querySelector("#condition"),
  humidity: document.querySelector("#humidity"),
  wind: document.querySelector("#wind"),
  feelsLike: document.querySelector("#feelsLike"),
  currentIcon: document.querySelector("#currentIcon"),
  forecastList: document.querySelector("#forecastList"),
  hourlyList: document.querySelector("#hourlyList"),
  timezoneLabel: document.querySelector("#timezoneLabel"),
  searchForm: document.querySelector("#searchForm"),
  citySearch: document.querySelector("#citySearch"),
  searchResults: document.querySelector("#searchResults"),
  locationButton: document.querySelector("#locationButton"),
  favoriteButton: document.querySelector("#favoriteButton"),
  toast: document.querySelector("#toast"),
  geminiButton: document.querySelector("#geminiButton"),
  geminiContent: document.querySelector("#geminiContent"),
};

function weatherMeta(code) {
  if (code === 0) return { label: "Musaffo osmon", icon: "sun" };
  if (code <= 2) return { label: "Qisman bulutli", icon: "partly" };
  if (code === 3) return { label: "Bulutli", icon: "cloud" };
  if ([45, 48].includes(code)) return { label: "Tuman", icon: "fog" };
  if ([51, 53, 55, 56, 57].includes(code)) return { label: "Mayda yomgʻir", icon: "rain" };
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return { label: "Yomgʻir", icon: "rain" };
  if ([71, 73, 75, 77, 85, 86].includes(code)) return { label: "Qor", icon: "snow" };
  if ([95, 96, 99].includes(code)) return { label: "Momaqaldiroq", icon: "storm" };
  return { label: "Havo oʻzgaruvchan", icon: "partly" };
}

function iconSvg(type) {
  const iconStyles = `
    <svg class="weather-icon" viewBox="0 0 160 160" aria-hidden="true">
      <defs>
        <linearGradient id="sunFill" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#FFE985"/><stop offset="1" stop-color="#F3B84B"/></linearGradient>
        <linearGradient id="cloudFill" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#EFF5FF"/><stop offset="1" stop-color="#9BAECD"/></linearGradient>
        <filter id="shadow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="8" stdDeviation="7" flood-opacity=".18"/></filter>
      </defs>`;

  const sun = `<g transform="translate(80 78)" filter="url(#shadow)">
      <circle r="32" fill="url(#sunFill)"/>
      <g stroke="#F7C85A" stroke-width="7" stroke-linecap="round">
        <path d="M0-48v-10M0 48v10M48 0h10M-48 0h-10M34-34l7-7M-34 34l-7 7M34 34l7 7M-34-34l-7-7"/>
      </g></g>`;
  const cloud = `<g transform="translate(80 94)" filter="url(#shadow)">
      <path d="M-43 8c-1-18 13-33 31-33 3-20 21-29 37-20 15-1 27 11 27 26 15 2 24 12 24 27 0 15-12 27-28 27h-91c-17 0-30-10-30-24 0-11 12-22 30-22Z" fill="url(#cloudFill)"/>
    </g>`;

  let art = sun;
  if (type === "cloud") art = cloud;
  if (type === "partly") art = `<g transform="translate(16 18) scale(.68)" filter="url(#shadow)">${sun.replace('<g transform="translate(80 78)"', '<g transform="translate(66 64)"')}</g><g transform="translate(80 100) scale(.82)" filter="url(#shadow)">
    <path d="M-43 8c-1-18 13-33 31-33 3-20 21-29 37-20 15-1 27 11 27 26 15 2 24 12 24 27 0 15-12 27-28 27h-91c-17 0-30-10-30-24 0-11 12-22 30-22Z" fill="url(#cloudFill)"/>
  </g>`;
  if (type === "rain") art = cloud + `<g stroke="#72A7FF" stroke-width="7" stroke-linecap="round"><path d="M52 129l-8 17M82 129l-8 17M112 129l-8 17"/></g>`;
  if (type === "storm") art = cloud + `<path d="m82 122-18 31h18l-5 24 27-35H86l8-20Z" fill="#FFD66B"/>`;
  if (type === "snow") art = cloud + `<g fill="#DDEAFF"><circle cx="50" cy="128" r="5"/><circle cx="80" cy="137" r="5"/><circle cx="112" cy="128" r="5"/></g>`;
  if (type === "fog") art = `<g fill="none" stroke="url(#cloudFill)" stroke-width="9" stroke-linecap="round"><path d="M30 62h100M22 82h116M34 102h92M48 122h64"/></g>`;

  return iconStyles + art + "</svg>";
}

function miniIcon(type) {
  const svg = iconSvg(type).replace('class="weather-icon"', 'class="mini-icon"');
  return svg;
}

function temp(value) {
  if (!Number.isFinite(value)) return "—";
  return state.unit === "c" ? Math.round(value) : Math.round(value * 9 / 5 + 32);
}

function formatDay(dateString, withDate = false) {
  const date = new Date(`${dateString}T12:00:00`);
  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);
  if (date.toDateString() === today.toDateString()) return withDate ? "Bugun" : "Bugun";
  if (date.toDateString() === tomorrow.toDateString()) return "Ertaga";
  return new Intl.DateTimeFormat("uz-UZ", withDate ? { weekday: "short", day: "numeric", month: "short" } : { weekday: "long" }).format(date);
}

async function loadWeather(location) {
  state.location = location;
  els.cityName.textContent = "Yuklanmoqda...";
  try {
    const params = new URLSearchParams({
      latitude: location.latitude,
      longitude: location.longitude,
      current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m",
      hourly: "temperature_2m,weather_code",
      daily: "weather_code,temperature_2m_max,temperature_2m_min",
      timezone: "auto",
      forecast_days: "7",
    });
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
    if (!response.ok) throw new Error("Ob-havo maʼlumoti olinmadi");
    state.weather = await response.json();
    renderWeather(location);
  } catch (error) {
    state.weather = createFallbackWeather();
    renderWeather(location);
    showToast("Tarmoq mavjud emas — demo maʼlumot ko‘rsatilmoqda");
  }
}

function createFallbackWeather() {
  const now = new Date();
  const dates = [];
  const hourly = [];
  for (let index = 0; index < 7; index += 1) {
    const date = new Date(now);
    date.setDate(now.getDate() + index);
    dates.push(date.toISOString().slice(0, 10));
  }
  for (let index = 0; index < 24; index += 1) {
    const date = new Date(now);
    date.setHours(index, 0, 0, 0);
    hourly.push(date.toISOString().slice(0, 16));
  }
  const currentCode = 1;
  const currentHour = now.getHours();
  return {
    timezone: "Asia/Tashkent",
    timezone_abbreviation: "UZT",
    current: {
      temperature_2m: 18,
      relative_humidity_2m: 52,
      apparent_temperature: 17,
      weather_code: currentCode,
      wind_speed_10m: 9,
      time: hourly[currentHour],
    },
    hourly: {
      time: hourly,
      temperature_2m: [12,12,11,11,10,11,13,16,18,21,23,24,25,25,24,23,22,20,18,16,15,14,13,12],
      weather_code: [1,1,1,0,0,0,1,1,1,1,2,2,2,1,1,1,2,2,1,1,1,1,1,1],
    },
    daily: {
      time: dates,
      weather_code: [1,0,2,61,1,0,2],
      temperature_2m_max: [24,26,25,21,23,27,25],
      temperature_2m_min: [12,13,14,15,13,15,14],
    },
  };
}

function renderWeather(location) {
  const w = state.weather;
  if (!w) return;
  const current = w.current;
  const meta = weatherMeta(current.weather_code);
  const now = new Date();

  els.cityName.textContent = location.name;
  els.dateLabel.textContent = new Intl.DateTimeFormat("uz-UZ", {
    weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit",
  }).format(now);
  els.temperature.textContent = temp(current.temperature_2m);
  els.condition.textContent = meta.label;
  els.humidity.textContent = `${current.relative_humidity_2m}%`;
  els.wind.textContent = `${Math.round(current.wind_speed_10m)} km/h`;
  els.feelsLike.textContent = `${temp(current.apparent_temperature)}°`;
  els.currentIcon.innerHTML = iconSvg(meta.icon);
  els.timezoneLabel.textContent = w.timezone_abbreviation || w.timezone || "Mahalliy vaqt";

  els.forecastList.innerHTML = w.daily.time.map((day, index) => {
    const dayMeta = weatherMeta(w.daily.weather_code[index]);
    return `<article class="forecast-row">
      <div class="forecast-day"><strong>${formatDay(day)}</strong><small>${formatDay(day, true)}</small></div>
      ${miniIcon(dayMeta.icon)}
      <div class="forecast-temp"><strong>${temp(w.daily.temperature_2m_max[index])}°</strong><span>${temp(w.daily.temperature_2m_min[index])}°</span></div>
    </article>`;
  }).join("");

  const currentHour = w.current.time.slice(11, 13);
  const start = Math.max(0, w.hourly.time.findIndex(time => time.slice(11, 13) === currentHour));
  els.hourlyList.innerHTML = w.hourly.time.slice(start, start + 8).map((time, offset) => {
    const index = start + offset;
    const hourMeta = weatherMeta(w.hourly.weather_code[index]);
    const hour = Number(time.slice(11, 13));
    const label = offset === 0 ? "Hozir" : `${String(hour).padStart(2, "0")}:00`;
    return `<article class="hour-item"><small>${label}</small>${miniIcon(hourMeta.icon)}<strong>${temp(w.hourly.temperature_2m[index])}°</strong></article>`;
  }).join("");

  updateFavoriteButton();
}

function getFavorites() {
  try { return JSON.parse(localStorage.getItem("weather-favorites") || "[]"); }
  catch { return []; }
}

function updateFavoriteButton() {
  const saved = getFavorites().some(item => item.latitude === state.location.latitude && item.longitude === state.location.longitude);
  els.favoriteButton.classList.toggle("saved", saved);
}

els.favoriteButton.addEventListener("click", () => {
  const favorites = getFavorites();
  const key = `${state.location.latitude}-${state.location.longitude}`;
  const exists = favorites.some(item => `${item.latitude}-${item.longitude}` === key);
  const next = exists
    ? favorites.filter(item => `${item.latitude}-${item.longitude}` !== key)
    : [state.location, ...favorites].slice(0, 8);
  localStorage.setItem("weather-favorites", JSON.stringify(next));
  updateFavoriteButton();
  showToast(exists ? "Saqlanganlardan olib tashlandi" : "Shahar saqlandi");
});

document.querySelectorAll(".unit").forEach(button => {
  button.addEventListener("click", () => {
    state.unit = button.dataset.unit;
    document.querySelectorAll(".unit").forEach(item => item.classList.toggle("active", item === button));
    if (state.weather) renderWeather(state.location);
  });
});

let searchTimer;
els.citySearch.addEventListener("input", () => {
  clearTimeout(searchTimer);
  const query = els.citySearch.value.trim();
  if (query.length < 2) {
    els.searchResults.classList.remove("open");
    return;
  }
  searchTimer = setTimeout(() => searchCities(query), 280);
});

async function searchCities(query) {
  try {
    const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=6&language=uz&format=json`);
    const data = await response.json();
    const results = data.results || [];
    els.searchResults.innerHTML = results.length
      ? results.map((item, index) => `<button class="search-result" type="button" data-index="${index}">
          <span>${item.name}</span><span>${[item.admin1, item.country].filter(Boolean).join(", ")}</span>
        </button>`).join("")
      : `<div class="search-result"><span>Shahar topilmadi</span></div>`;
    els.searchResults.classList.add("open");
    els.searchResults.querySelectorAll(".search-result[data-index]").forEach((button, index) => {
      button.addEventListener("click", () => {
        const item = results[index];
        els.citySearch.value = "";
        els.searchResults.classList.remove("open");
        loadWeather({
          name: item.name,
          country: item.country,
          latitude: item.latitude,
          longitude: item.longitude,
        });
      });
    });
  } catch {
    showToast("Shaharlarni qidirib boʻlmadi");
  }
}

els.searchForm.addEventListener("submit", event => event.preventDefault());

els.locationButton.addEventListener("click", () => {
  if (!navigator.geolocation) return showToast("Brauzer joylashuvni qoʻllamaydi");
  els.locationButton.disabled = true;
  navigator.geolocation.getCurrentPosition(async position => {
    els.locationButton.disabled = false;
    const { latitude, longitude } = position.coords;
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&accept-language=uz`);
      const data = await response.json();
      const name = data.address.city || data.address.town || data.address.village || data.address.state || "Joriy joylashuv";
      loadWeather({ name, country: data.address.country || "", latitude, longitude });
    } catch {
      loadWeather({ name: "Joriy joylashuv", country: "", latitude, longitude });
    }
  }, () => {
    els.locationButton.disabled = false;
    showToast("Joylashuvga ruxsat berilmadi");
  }, { enableHighAccuracy: true, timeout: 10000 });
});

document.addEventListener("keydown", event => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    els.citySearch.focus();
  }
  if (event.key === "Escape") els.searchResults.classList.remove("open");
});

document.querySelector("#savedCitiesButton").addEventListener("click", () => {
  const favorites = getFavorites();
  if (!favorites.length) return showToast("Saqlangan shaharlar yoʻq");
  els.searchResults.innerHTML = favorites.map((item, index) => `<button class="search-result" type="button" data-saved="${index}">
    <span>${item.name}</span><span>${item.country || "Saqlangan"}</span>
  </button>`).join("");
  els.searchResults.classList.add("open");
  els.searchResults.querySelectorAll("[data-saved]").forEach(button => {
    button.addEventListener("click", () => {
      els.searchResults.classList.remove("open");
      loadWeather(favorites[Number(button.dataset.saved)]);
    });
  });
});

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => els.toast.classList.remove("show"), 2600);
}

async function askGemini() {
  if (!state.weather) return;
  els.geminiButton.disabled = true;
  els.geminiButton.textContent = "Tahlil...";
  els.geminiContent.innerHTML = "<p>Gemini bugungi ob-havoni tahlil qilmoqda...</p>";

  try {
    const response = await fetch("/api/gemini", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        city: state.location.name,
        temperature: Math.round(state.weather.current.temperature_2m),
        condition: weatherMeta(state.weather.current.weather_code).label,
        humidity: state.weather.current.relative_humidity_2m,
        wind: Math.round(state.weather.current.wind_speed_10m),
        feelsLike: Math.round(state.weather.current.apparent_temperature),
      }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Gemini javob bermadi");

    els.geminiContent.innerHTML = `
      <p><strong>${data.title || "Bugungi tavsiya"}</strong></p>
      <div class="ai-grid">
        <article><small>Kiyim</small>${data.clothing || "Ob-havoga mos kiyim tanlang."}</article>
        <article><small>Faoliyat</small>${data.activity || "Kun rejasini ob-havoga moslang."}</article>
        <article><small>Maslahat</small>${data.advice || "Ob-havoga ehtiyotkorlik bilan munosabat bildiring."}</article>
      </div>`;
  } catch (error) {
    els.geminiContent.innerHTML = `<p>${error.message}</p>`;
  } finally {
    els.geminiButton.disabled = false;
    els.geminiButton.textContent = "Yangilash";
  }
}

els.geminiButton.addEventListener("click", askGemini);

loadWeather(state.location);
