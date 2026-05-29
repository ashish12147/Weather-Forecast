/**
 * Weather Dashboard Application
 * Uses Open-Meteo APIs for city search, current conditions, and 5-day forecast.
 */

const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const STORAGE_KEY = 'weather_recent_cities';
const MAX_RECENT_CITIES = 5;

let currentWeatherData = null;
let currentUnit = 'celsius';

const $ = (id) => document.getElementById(id);

const elements = {
  cityInput: $('city-input'),
  searchBtn: $('search-btn'),
  locationBtn: $('location-btn'),
  celsiusBtn: $('celsius-btn'),
  fahrenheitBtn: $('fahrenheit-btn'),
  recentDropdown: $('recent-dropdown'),
  currentWeather: $('current-weather'),
  forecastSection: $('forecast-section'),
  forecastGrid: $('forecast-grid'),
  loadingSkeleton: $('loading-skeleton'),
  weatherAlert: $('weather-alert'),
  alertMessage: $('alert-message'),
  toastContainer: $('toast-container'),
  cityName: $('city-name'),
  weatherIcon: $('weather-icon'),
  currentTemp: $('current-temp'),
  weatherDesc: $('weather-desc'),
  humidity: $('humidity'),
  windSpeed: $('wind-speed'),
};

document.addEventListener('DOMContentLoaded', () => {
  setupEventListeners();
  updateUnitToggle();
});

function setupEventListeners() {
  elements.searchBtn.addEventListener('click', handleSearch);
  elements.locationBtn.addEventListener('click', handleGeolocation);
  elements.celsiusBtn.addEventListener('click', () => setTemperatureUnit('celsius'));
  elements.fahrenheitBtn.addEventListener('click', () => setTemperatureUnit('fahrenheit'));

  elements.cityInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      handleSearch();
    }
  });

  elements.cityInput.addEventListener('focus', showRecentDropdown);
  elements.cityInput.addEventListener('input', showRecentDropdown);

  document.addEventListener('click', (event) => {
    const wrapper = $('input-wrapper');
    if (wrapper && !wrapper.contains(event.target)) {
      hideRecentDropdown();
    }
  });
}

function handleSearch() {
  const city = elements.cityInput.value.trim();

  if (!city) {
    showToast('Please enter a city name.', 'error');
    elements.cityInput.focus();
    return;
  }

  if (!/^[\p{L}\s'.,-]+$/u.test(city)) {
    showToast('Please enter a valid city name using letters only.', 'error');
    elements.cityInput.focus();
    return;
  }

  hideRecentDropdown();
  fetchWeatherByCity(city);
}

function handleGeolocation() {
  if (!navigator.geolocation) {
    showToast('Geolocation is not supported by this browser.', 'error');
    return;
  }

  showToast('Getting your location...', 'info');
  showLoading();

  navigator.geolocation.getCurrentPosition(
    (position) => {
      const { latitude, longitude } = position.coords;
      fetchWeatherByCoords(latitude, longitude, 'Current Location', false);
    },
    (error) => {
      hideLoading();
      if (error.code === error.PERMISSION_DENIED) {
        showToast('Location access was denied. Please allow location access and try again.', 'error');
      } else if (error.code === error.POSITION_UNAVAILABLE) {
        showToast('Location information is unavailable right now.', 'error');
      } else if (error.code === error.TIMEOUT) {
        showToast('Location request timed out. Please try again.', 'error');
      } else {
        showToast('Could not read your current location.', 'error');
      }
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 }
  );
}

async function fetchWeatherByCity(city) {
  showLoading();

  try {
    const location = await geocodeCity(city);
    const weather = await fetchForecast(location);

    saveRecentCity(location.searchLabel);
    displayCurrentWeather(weather.current);
    displayForecast(weather.forecast);
    checkExtremeTemperature(weather.current.tempC);
    applyWeatherTheme(weather.current.condition.theme);

    hideLoading();
    showToast(`Weather loaded for ${location.displayName}.`, 'success');
  } catch (error) {
    hideLoading();
    handleApiError(error);
  }
}

async function fetchWeatherByCoords(latitude, longitude, label, shouldSaveRecent = false) {
  showLoading();

  try {
    const location = {
      latitude,
      longitude,
      displayName: label,
      searchLabel: label,
    };
    const weather = await fetchForecast(location);

    if (shouldSaveRecent) {
      saveRecentCity(location.searchLabel);
    }

    displayCurrentWeather(weather.current);
    displayForecast(weather.forecast);
    checkExtremeTemperature(weather.current.tempC);
    applyWeatherTheme(weather.current.condition.theme);

    hideLoading();
    showToast(`Weather loaded for ${location.displayName}.`, 'success');
  } catch (error) {
    hideLoading();
    handleApiError(error);
  }
}

async function geocodeCity(city) {
  const url = `${GEOCODING_URL}?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error('Unable to search for that city.');
  }

  const data = await response.json();
  const place = data.results?.[0];

  if (!place) {
    throw new Error('City not found.');
  }

  const region = [place.admin1, place.country].filter(Boolean).join(', ');
  const displayName = region ? `${place.name}, ${region}` : place.name;

  return {
    latitude: place.latitude,
    longitude: place.longitude,
    displayName,
    searchLabel: place.name,
  };
}

async function fetchForecast(location) {
  const params = new URLSearchParams({
    latitude: location.latitude,
    longitude: location.longitude,
    current: 'temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m',
    hourly: 'relative_humidity_2m',
    daily: 'weather_code,temperature_2m_max,wind_speed_10m_max',
    timezone: 'auto',
    forecast_days: '6',
  });

  const response = await fetch(`${FORECAST_URL}?${params.toString()}`);

  if (!response.ok) {
    throw new Error('Unable to load weather forecast.');
  }

  const data = await response.json();
  return normalizeForecast(location, data);
}

function normalizeForecast(location, data) {
  const currentCondition = getWeatherCondition(data.current.weather_code);

  return {
    current: {
      name: location.displayName,
      date: new Date(data.current.time),
      tempC: data.current.temperature_2m,
      humidity: data.current.relative_humidity_2m,
      windSpeed: data.current.wind_speed_10m,
      condition: currentCondition,
    },
    forecast: buildDailyForecast(data),
  };
}

function buildDailyForecast(data) {
  const days = [];
  const daily = data.daily;

  for (let index = 1; index < Math.min(daily.time.length, 6); index += 1) {
    const date = daily.time[index];
    const condition = getWeatherCondition(daily.weather_code[index]);

    days.push({
      date,
      tempC: daily.temperature_2m_max[index],
      windSpeed: daily.wind_speed_10m_max[index],
      humidity: getAverageHumidityForDate(data.hourly, date),
      condition,
    });
  }

  return days;
}

function getAverageHumidityForDate(hourly, date) {
  if (!hourly?.time || !hourly?.relative_humidity_2m) {
    return null;
  }

  const values = hourly.time
    .map((time, index) => (time.startsWith(date) ? hourly.relative_humidity_2m[index] : null))
    .filter((value) => Number.isFinite(value));

  if (values.length === 0) {
    return null;
  }

  const average = values.reduce((sum, value) => sum + value, 0) / values.length;
  return Math.round(average);
}

function displayCurrentWeather(data) {
  currentWeatherData = data;

  elements.cityName.textContent = `${data.name} (${formatDateShort(data.date)})`;
  elements.humidity.textContent = `${Math.round(data.humidity)}%`;
  elements.windSpeed.textContent = `${data.windSpeed.toFixed(1)} km/h`;
  elements.weatherIcon.innerHTML = data.condition.icon;
  elements.weatherIcon.setAttribute('aria-label', data.condition.description);
  elements.weatherDesc.textContent = data.condition.description;

  renderCurrentTemperature();
  elements.currentWeather.classList.remove('hidden');

  const card = elements.currentWeather.querySelector('.weather-card');
  card.classList.remove('fade-in');
  void card.offsetWidth;
  card.classList.add('fade-in');
}

function displayForecast(days) {
  elements.forecastGrid.innerHTML = '';

  days.forEach((day) => {
    const card = document.createElement('div');
    card.className = 'forecast-card fade-in';

    card.innerHTML = `
      <p class="forecast-date">${formatDateShort(new Date(day.date))}</p>
      <div class="forecast-condition" role="img" aria-label="${day.condition.description}">${day.condition.icon}</div>
      <p class="forecast-detail"><span class="metric-icon">&#127777;&#65039;</span>Temp: <span class="value">${day.tempC.toFixed(1)}&deg;C</span></p>
      <p class="forecast-detail"><span class="metric-icon">&#128168;</span>Wind: <span class="value">${day.windSpeed.toFixed(1)} km/h</span></p>
      <p class="forecast-detail"><span class="metric-icon">&#128167;</span>Humidity: <span class="value">${day.humidity ?? 'N/A'}%</span></p>
    `;

    elements.forecastGrid.appendChild(card);
  });

  elements.forecastSection.classList.remove('hidden');
}

function setTemperatureUnit(unit) {
  currentUnit = unit;
  updateUnitToggle();
  renderCurrentTemperature();
}

function updateUnitToggle() {
  const isCelsius = currentUnit === 'celsius';
  elements.celsiusBtn.classList.toggle('active', isCelsius);
  elements.fahrenheitBtn.classList.toggle('active', !isCelsius);
  elements.celsiusBtn.setAttribute('aria-pressed', String(isCelsius));
  elements.fahrenheitBtn.setAttribute('aria-pressed', String(!isCelsius));
}

function renderCurrentTemperature() {
  if (!currentWeatherData) {
    elements.currentTemp.textContent = '-';
    return;
  }

  if (currentUnit === 'fahrenheit') {
    elements.currentTemp.textContent = `${celsiusToFahrenheit(currentWeatherData.tempC).toFixed(1)}\u00b0F`;
  } else {
    elements.currentTemp.textContent = `${currentWeatherData.tempC.toFixed(1)}\u00b0C`;
  }
}

function checkExtremeTemperature(tempC) {
  if (tempC > 40) {
    elements.alertMessage.textContent = ` Current temperature is ${Math.round(tempC)}\u00b0C - stay hydrated and avoid direct sunlight.`;
    elements.weatherAlert.classList.remove('hidden');
  } else {
    elements.weatherAlert.classList.add('hidden');
  }
}

function applyWeatherTheme(theme) {
  document.body.classList.remove(
    'weather-clear',
    'weather-cloudy',
    'weather-rainy',
    'weather-snowy',
    'weather-stormy',
    'weather-foggy'
  );
  document.body.classList.add(`weather-${theme}`);
}

function getWeatherCondition(code) {
  if (code === 0) {
    return { description: 'Clear sky', icon: '&#9728;&#65039;', theme: 'clear' };
  }
  if ([1, 2].includes(code)) {
    return { description: 'Partly cloudy', icon: '&#127780;&#65039;', theme: 'cloudy' };
  }
  if (code === 3) {
    return { description: 'Overcast', icon: '&#9729;&#65039;', theme: 'cloudy' };
  }
  if ([45, 48].includes(code)) {
    return { description: 'Foggy', icon: '&#127787;&#65039;', theme: 'foggy' };
  }
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) {
    return { description: 'Rainy', icon: '&#127783;&#65039;', theme: 'rainy' };
  }
  if ([71, 73, 75, 77, 85, 86].includes(code)) {
    return { description: 'Snowy', icon: '&#10052;&#65039;', theme: 'snowy' };
  }
  if ([95, 96, 99].includes(code)) {
    return { description: 'Thunderstorm', icon: '&#9928;&#65039;', theme: 'stormy' };
  }

  return { description: 'Weather update', icon: '&#127781;&#65039;', theme: 'cloudy' };
}

function saveRecentCity(city) {
  let cities = getRecentCities();
  cities = cities.filter((item) => item.toLowerCase() !== city.toLowerCase());
  cities.unshift(city);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cities.slice(0, MAX_RECENT_CITIES)));
}

function getRecentCities() {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

function showRecentDropdown() {
  const cities = getRecentCities();
  const query = elements.cityInput.value.trim().toLowerCase();

  if (cities.length === 0) {
    hideRecentDropdown();
    return;
  }

  const filtered = query ? cities.filter((city) => city.toLowerCase().includes(query)) : cities;

  if (filtered.length === 0) {
    hideRecentDropdown();
    return;
  }

  elements.recentDropdown.innerHTML = `
    <div class="recent-dropdown-header">Recent Searches</div>
    ${filtered
      .map(
        (city) => `
          <button class="recent-dropdown-item" type="button" data-city="${city}">
            <span aria-hidden="true">&#128339;</span>
            <span>${city}</span>
          </button>
        `
      )
      .join('')}
  `;

  elements.recentDropdown.querySelectorAll('.recent-dropdown-item').forEach((item) => {
    item.addEventListener('click', () => {
      const selectedCity = item.getAttribute('data-city');
      elements.cityInput.value = selectedCity;
      hideRecentDropdown();
      fetchWeatherByCity(selectedCity);
    });
  });

  elements.recentDropdown.classList.remove('hidden');
}

function hideRecentDropdown() {
  elements.recentDropdown.classList.add('hidden');
}

function showLoading() {
  elements.loadingSkeleton.classList.remove('hidden');
  elements.currentWeather.classList.add('hidden');
  elements.forecastSection.classList.add('hidden');
  elements.weatherAlert.classList.add('hidden');
}

function hideLoading() {
  elements.loadingSkeleton.classList.add('hidden');
}

function handleApiError(error) {
  const message = error.message || 'Something went wrong.';

  if (message.toLowerCase().includes('city not found')) {
    showToast('City not found. Please check the spelling and try again.', 'error');
  } else if (message.toLowerCase().includes('failed to fetch')) {
    showToast('Network error. Please check your internet connection.', 'error');
  } else {
    showToast(message, 'error');
  }
}

function showToast(message, type = 'info', duration = 4000) {
  const iconMap = {
    error: '&#10060;',
    warning: '&#9888;&#65039;',
    success: '&#9989;',
    info: '&#8505;&#65039;',
  };

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span class="toast-icon" aria-hidden="true">${iconMap[type]}</span>
    <span>${message}</span>
  `;

  elements.toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('toast-exit');
    setTimeout(() => toast.remove(), 400);
  }, duration);
}

function formatDateShort(date) {
  const normalizedDate = new Date(date);
  const year = normalizedDate.getFullYear();
  const month = String(normalizedDate.getMonth() + 1).padStart(2, '0');
  const day = String(normalizedDate.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function celsiusToFahrenheit(celsius) {
  return (celsius * 9) / 5 + 32;
}
