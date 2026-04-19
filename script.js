const loader = document.getElementById("loader");
const installBtn = document.getElementById("installBtn");
const rainAudio = document.getElementById("rainAudio");
const weatherVideo = document.getElementById("weatherVideo");
const soundBtn = document.getElementById("soundBtn");
const rainCanvas = document.getElementById("rainCanvas");
const ctx = rainCanvas.getContext("2d");

let deferredPrompt;
let chartInstance = null;
let soundEnabled = true;
let rainDrops = [];
let isRaining = false;

function showLoader(show) {
  loader.style.display = show ? "block" : "none";
}

function formatDate() {
  return new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric"
  });
}

function shortDay(dateStr) {
  return new Date(dateStr).toLocaleDateString("en-US", { weekday: "short" });
}

async function getCityName(lat, lon) {
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`);
    const data = await res.json();
    return data.address.city || data.address.town || data.address.village || data.address.county || "My Location";
  } catch {
    return "My Location";
  }
}

async function getWeather(city) {
  try {
    showLoader(true);
    const res = await fetch(`https://wttr.in/${encodeURIComponent(city)}?format=j1`);
    if (!res.ok) throw new Error("Failed to fetch weather");
    const data = await res.json();
    updateUI(city, data);
  } catch (err) {
    console.error(err);
    alert("Could not fetch weather.");
  } finally {
    showLoader(false);
  }
}

function updateUI(city, data) {
  const current = data.current_condition[0];
  const condition = current.weatherDesc[0].value;

  document.getElementById("cityName").innerText = city;
  document.getElementById("temp").innerText = `${current.temp_C}°`;
  document.getElementById("desc").innerText = condition;
  document.getElementById("humidity").innerText = `${current.humidity}%`;
  document.getElementById("wind").innerText = `${current.windspeedKmph} km/h`;
  document.getElementById("date").innerText = formatDate();

  renderForecast(data.weather.slice(0, 3));
  renderChart(data.weather.slice(0, 3));
  updateWeatherMedia(condition, Number(current.temp_C));
}

function renderForecast(days) {
  const forecast = document.getElementById("forecast");
  forecast.innerHTML = "";

  days.forEach(day => {
    const card = document.createElement("div");
    card.className = "day";
    card.innerHTML = `
      <p class="day-name">${shortDay(day.date)}</p>
      <p class="day-temp">${day.avgtempC}°</p>
      <p class="day-desc">${day.hourly?.[4]?.weatherDesc?.[0]?.value || "Weather"}</p>
    `;
    forecast.appendChild(card);
  });
}

function renderChart(days) {
  const labels = days.map(day => shortDay(day.date));
  const temps = days.map(day => Number(day.avgtempC));
  const maxTemps = days.map(day => Number(day.maxtempC));
  const minTemps = days.map(day => Number(day.mintempC));

  const chartCanvas = document.getElementById("tempChart");

  if (chartInstance) {
    chartInstance.destroy();
  }

  chartInstance = new Chart(chartCanvas, {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: "Avg",
          data: temps,
          borderWidth: 3,
          tension: 0.4,
          borderColor: "rgba(255,255,255,0.95)",
          backgroundColor: "rgba(255,255,255,0.12)",
          fill: true,
          pointRadius: 4,
          pointBackgroundColor: "rgba(255,255,255,1)"
        },
        {
          label: "Max",
          data: maxTemps,
          borderWidth: 2,
          tension: 0.35,
          borderColor: "rgba(255, 196, 0, 0.9)",
          fill: false,
          pointRadius: 3
        },
        {
          label: "Min",
          data: minTemps,
          borderWidth: 2,
          tension: 0.35,
          borderColor: "rgba(120, 190, 255, 0.9)",
          fill: false,
          pointRadius: 3
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: {
            color: "rgba(255,255,255,0.8)",
            boxWidth: 10,
            boxHeight: 10
          }
        }
      },
      scales: {
        x: {
          ticks: { color: "rgba(255,255,255,0.7)" },
          grid: { color: "rgba(255,255,255,0.06)" }
        },
        y: {
          ticks: {
            color: "rgba(255,255,255,0.7)",
            callback: value => value + "°"
          },
          grid: { color: "rgba(255,255,255,0.06)" }
        }
      }
    }
  });
}

function updateWeatherMedia(condition, temp) {
  const c = condition.toLowerCase();

  if (c.includes("rain") || c.includes("drizzle") || c.includes("thunder")) {
    setVideo("videos/rain.mp4");
    setRain(true);
    playRainSound();
  } else if (c.includes("cloud") || c.includes("overcast") || c.includes("mist")) {
    setVideo("videos/clouds.mp4");
    setRain(false);
    stopRainSound();
  } else if (c.includes("sunny") || c.includes("clear") || temp >= 30) {
    setVideo("videos/clear.mp4");
    setRain(false);
    stopRainSound();
  } else {
    setVideo("videos/clear.mp4");
    setRain(false);
    stopRainSound();
  }
}

function setVideo(src) {
  const currentSrc = weatherVideo.querySelector("source").getAttribute("src");
  if (currentSrc === src) return;
  weatherVideo.querySelector("source").setAttribute("src", src);
  weatherVideo.load();
  weatherVideo.play().catch(() => {});
}

function playRainSound() {
  if (!soundEnabled) return;
  rainAudio.volume = 0.35;
  rainAudio.play().catch(() => {});
}

function stopRainSound() {
  rainAudio.pause();
  rainAudio.currentTime = 0;
}

soundBtn.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  soundBtn.innerHTML = soundEnabled
    ? '<i class="ri-volume-up-line"></i>'
    : '<i class="ri-volume-mute-line"></i>';

  if (!soundEnabled) {
    stopRainSound();
  } else if (isRaining) {
    playRainSound();
  }
});

function resizeCanvas() {
  rainCanvas.width = window.innerWidth;
  rainCanvas.height = window.innerHeight;
}

function createRainDrops(count = 180) {
  rainDrops = [];
  for (let i = 0; i < count; i++) {
    rainDrops.push({
      x: Math.random() * rainCanvas.width,
      y: Math.random() * rainCanvas.height,
      len: Math.random() * 20 + 10,
      speed: Math.random() * 6 + 8,
      opacity: Math.random() * 0.35 + 0.15
    });
  }
}

function setRain(active) {
  isRaining = active;
  if (active && rainDrops.length === 0) {
    createRainDrops();
  }
}

function drawRain() {
  ctx.clearRect(0, 0, rainCanvas.width, rainCanvas.height);

  if (isRaining) {
    ctx.lineWidth = 1.2;
    for (let drop of rainDrops) {
      ctx.beginPath();
      ctx.strokeStyle = `rgba(180,220,255,${drop.opacity})`;
      ctx.moveTo(drop.x, drop.y);
      ctx.lineTo(drop.x - 3, drop.y + drop.len);
      ctx.stroke();

      drop.y += drop.speed;
      drop.x -= 1.2;

      if (drop.y > rainCanvas.height || drop.x < -20) {
        drop.x = Math.random() * rainCanvas.width;
        drop.y = -20;
      }
    }
  }

  requestAnimationFrame(drawRain);
}

function getLocationWeather() {
  if (!navigator.geolocation) {
    getWeather("Haifa");
    return;
  }

  navigator.geolocation.getCurrentPosition(
    async pos => {
      try {
        showLoader(true);
        const { latitude, longitude } = pos.coords;
        const city = await getCityName(latitude, longitude);

        const res = await fetch(`https://wttr.in/${latitude},${longitude}?format=j1`);
        const data = await res.json();

        updateUI(city, data);
      } catch (err) {
        console.error(err);
        getWeather("Haifa");
      } finally {
        showLoader(false);
      }
    },
    () => getWeather("Haifa")
  );
}

document.getElementById("submit").addEventListener("click", () => {
  const city = document.getElementById("city").value.trim();
  if (city) getWeather(city);
});

document.getElementById("city").addEventListener("keydown", e => {
  if (e.key === "Enter") {
    const city = e.target.value.trim();
    if (city) getWeather(city);
  }
});

document.getElementById("locateBtn").addEventListener("click", getLocationWeather);

window.addEventListener("beforeinstallprompt", e => {
  e.preventDefault();
  deferredPrompt = e;
  installBtn.style.display = "block";
});

installBtn.addEventListener("click", async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  deferredPrompt = null;
  installBtn.style.display = "none";
});

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(console.error);
}

window.addEventListener("resize", () => {
  resizeCanvas();
  if (isRaining) createRainDrops();
});

resizeCanvas();
createRainDrops();
drawRain();
getLocationWeather();