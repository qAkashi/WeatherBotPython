const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const WEATHER_URL = "https://api.open-meteo.com/v1/forecast";
const LANG_STORAGE_KEY = "weather-lang";

const TRANSLATIONS = {
  en: {
    title: "Weather",
    subtitle: "Search any city for current conditions",
    placeholder: "Enter city name...",
    search: "Search",
    humidity: "Humidity",
    wind: "Wind",
    loading: "Loading weather data...",
    cityNotFound: 'City "{city}" not found. Try another name.',
    geocodeError: "Failed to look up city. Please try again.",
    weatherError: "Failed to fetch weather data. Please try again.",
    unknown: "Unknown",
    windUnit: "km/h",
    langLabel: "Language selection",
  },
  ru: {
    title: "Погода",
    subtitle: "Найдите любой город и узнайте текущую погоду",
    placeholder: "Введите название города...",
    search: "Найти",
    humidity: "Влажность",
    wind: "Ветер",
    loading: "Загрузка данных о погоде...",
    cityNotFound: 'Город «{city}» не найден. Попробуйте другое название.',
    geocodeError: "Не удалось найти город. Попробуйте ещё раз.",
    weatherError: "Не удалось получить данные о погоде. Попробуйте ещё раз.",
    unknown: "Неизвестно",
    windUnit: "км/ч",
    langLabel: "Выбор языка",
  },
};

const WMO_CODES = {
  0: { en: "Clear sky", ru: "Ясно", icon: "☀️" },
  1: { en: "Mainly clear", ru: "Преимущественно ясно", icon: "🌤️" },
  2: { en: "Partly cloudy", ru: "Переменная облачность", icon: "⛅" },
  3: { en: "Overcast", ru: "Пасмурно", icon: "☁️" },
  45: { en: "Foggy", ru: "Туман", icon: "🌫️" },
  48: { en: "Depositing rime fog", ru: "Изморозь", icon: "🌫️" },
  51: { en: "Light drizzle", ru: "Лёгкая морось", icon: "🌦️" },
  53: { en: "Moderate drizzle", ru: "Морось", icon: "🌦️" },
  55: { en: "Dense drizzle", ru: "Сильная морось", icon: "🌧️" },
  61: { en: "Slight rain", ru: "Небольшой дождь", icon: "🌧️" },
  63: { en: "Moderate rain", ru: "Дождь", icon: "🌧️" },
  65: { en: "Heavy rain", ru: "Сильный дождь", icon: "🌧️" },
  71: { en: "Slight snow", ru: "Небольшой снег", icon: "🌨️" },
  73: { en: "Moderate snow", ru: "Снег", icon: "🌨️" },
  75: { en: "Heavy snow", ru: "Сильный снег", icon: "❄️" },
  77: { en: "Snow grains", ru: "Снежная крупа", icon: "❄️" },
  80: { en: "Slight rain showers", ru: "Небольшой ливень", icon: "🌦️" },
  81: { en: "Moderate rain showers", ru: "Ливень", icon: "🌧️" },
  82: { en: "Violent rain showers", ru: "Сильный ливень", icon: "⛈️" },
  85: { en: "Slight snow showers", ru: "Небольшой снегопад", icon: "🌨️" },
  86: { en: "Heavy snow showers", ru: "Сильный снегопад", icon: "❄️" },
  95: { en: "Thunderstorm", ru: "Гроза", icon: "⛈️" },
  96: { en: "Thunderstorm with slight hail", ru: "Гроза с градом", icon: "⛈️" },
  99: { en: "Thunderstorm with heavy hail", ru: "Гроза с сильным градом", icon: "⛈️" },
};

const form = document.getElementById("search-form");
const cityInput = document.getElementById("city-input");
const searchBtn = document.getElementById("search-btn");
const statusEl = document.getElementById("status");
const weatherCard = document.getElementById("weather-card");
const langSwitch = document.querySelector(".lang-switch");

const cityNameEl = document.getElementById("city-name");
const countryEl = document.getElementById("country");
const weatherIconEl = document.getElementById("weather-icon");
const temperatureEl = document.getElementById("temperature");
const descriptionEl = document.getElementById("description");
const humidityEl = document.getElementById("humidity");
const windEl = document.getElementById("wind");

let currentLang = localStorage.getItem(LANG_STORAGE_KEY) || "ru";
let lastWeatherData = null;

init();

function init() {
  applyLanguage(currentLang);

  langSwitch.addEventListener("click", (event) => {
    const button = event.target.closest("[data-lang]");
    if (!button) return;

    const lang = button.dataset.lang;
    if (lang === currentLang) return;

    applyLanguage(lang);

    if (lastWeatherData) {
      renderWeather(lastWeatherData.location, lastWeatherData.weather);
    }
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const city = cityInput.value.trim();
    if (!city) return;

    await fetchWeather(city);
  });
}

function t(key, vars = {}) {
  let text = TRANSLATIONS[currentLang][key] || TRANSLATIONS.en[key] || key;

  Object.entries(vars).forEach(([name, value]) => {
    text = text.replace(`{${name}}`, value);
  });

  return text;
}

function applyLanguage(lang) {
  currentLang = lang;
  localStorage.setItem(LANG_STORAGE_KEY, lang);
  document.documentElement.lang = lang;
  document.title = t("title");

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });

  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    el.placeholder = t(el.dataset.i18nPlaceholder);
  });

  langSwitch.setAttribute("aria-label", t("langLabel"));

  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.lang === lang);
  });

  if (!searchBtn.disabled) {
    searchBtn.textContent = t("search");
  }
}

async function fetchWeather(city) {
  setLoading(true);
  hideWeather();
  showStatus(t("loading"));

  try {
    const location = await geocodeCity(city);
    const weather = await getWeather(location.latitude, location.longitude);
    lastWeatherData = { location, weather };
    renderWeather(location, weather);
    hideStatus();
    showWeather();
  } catch (error) {
    lastWeatherData = null;
    showStatus(error.message, true);
    hideWeather();
  } finally {
    setLoading(false);
  }
}

async function geocodeCity(city) {
  const params = new URLSearchParams({
    name: city,
    count: "5",
    language: currentLang,
  });

  const response = await fetch(`${GEOCODING_URL}?${params}`);

  if (!response.ok) {
    throw new Error(t("geocodeError"));
  }

  const data = await response.json();

  if (!data.results || data.results.length === 0) {
    throw new Error(t("cityNotFound", { city }));
  }

  return pickBestLocation(data.results, city);
}

function pickBestLocation(results, query) {
  const normalizedQuery = query.trim().toLowerCase();

  const exactMatch = results.find(
    (item) => item.name.toLowerCase() === normalizedQuery
  );
  if (exactMatch) return exactMatch;

  const startsWithMatch = results.find((item) =>
    item.name.toLowerCase().startsWith(normalizedQuery)
  );
  if (startsWithMatch) return startsWithMatch;

  return results[0];
}

async function getWeather(latitude, longitude) {
  const params = new URLSearchParams({
    latitude,
    longitude,
    current: "temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code",
    wind_speed_unit: "kmh",
  });

  const response = await fetch(`${WEATHER_URL}?${params}`);

  if (!response.ok) {
    throw new Error(t("weatherError"));
  }

  return response.json();
}

function renderWeather(location, data) {
  const current = data.current;
  const weatherInfo = WMO_CODES[current.weather_code] || {
    en: "Unknown",
    ru: "Неизвестно",
    icon: "🌡️",
  };

  cityNameEl.textContent = location.name;
  countryEl.textContent = formatCountry(location.country);
  weatherIconEl.textContent = weatherInfo.icon;
  temperatureEl.textContent = `${Math.round(current.temperature_2m)}°C`;
  descriptionEl.textContent = weatherInfo[currentLang] || weatherInfo.en;
  humidityEl.textContent = `${current.relative_humidity_2m}%`;
  windEl.textContent = `${Math.round(current.wind_speed_10m)} ${t("windUnit")}`;
}

function formatCountry(code) {
  if (!code) return "";

  try {
    return new Intl.DisplayNames([currentLang], { type: "region" }).of(code);
  } catch {
    return code;
  }
}

function setLoading(isLoading) {
  searchBtn.disabled = isLoading;
  searchBtn.textContent = isLoading ? "..." : t("search");
}

function showStatus(message, isError = false) {
  statusEl.hidden = false;
  statusEl.textContent = message;
  statusEl.classList.toggle("error", isError);
}

function hideStatus() {
  statusEl.hidden = true;
  statusEl.classList.remove("error");
}

function showWeather() {
  weatherCard.hidden = false;
}

function hideWeather() {
  weatherCard.hidden = true;
}
