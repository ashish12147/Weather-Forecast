# Weather Dashboard

A responsive weather forecast application built with HTML, Tailwind CSS, and vanilla JavaScript. It uses the free Open-Meteo APIs, so no API key is required.

## Features

- Search weather forecasts by city name.
- Use the browser's current location to load local weather.
- View current temperature, wind speed, humidity, and weather condition.
- Toggle today's temperature between Celsius and Fahrenheit.
- See a 5-day forecast with date, temperature, wind, humidity, and weather icons.
- Store recent city searches in `localStorage` and reload them from a dropdown.
- Show custom error and success messages without using browser `alert()`.
- Display an extreme-temperature warning when the current temperature is above 40°C.
- Change the page background dynamically for clear, cloudy, rainy, snowy, stormy, and foggy conditions.
- Adapt the layout for desktop, iPad Mini, and iPhone SE screen sizes.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Structure | HTML5 |
| Styling | Tailwind CSS v4 and custom CSS |
| Logic | Vanilla JavaScript |
| APIs | Open-Meteo Geocoding API and Forecast API |
| Storage | `localStorage` for recent searches |

## Project Structure

```text
weather forecast/
├── index.html
├── app.js
├── src/
│   └── input.css
├── dist/
│   └── output.css
├── package.json
├── package-lock.json
└── README.md
```

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Build the CSS:

   ```bash
   npm run build:css
   ```

3. Open `index.html` in a browser.

During development, run:

```bash
npm run dev:css
```

## Usage

1. Type a city name and press Enter or click Search.
2. Click Use Current Location to request browser geolocation.
3. Click a recent city from the dropdown to reload its weather.
4. Use the °C / °F buttons in the header to change only today's temperature.
5. Read the 5-day forecast cards for upcoming temperature, wind, humidity, and condition.

## Notes for Submission

- Do not include `node_modules/` in the submitted ZIP.
- Keep `dist/output.css` if the evaluator will open `index.html` directly.
- The app does not require a private API key.
