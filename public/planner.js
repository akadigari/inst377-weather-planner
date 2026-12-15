let weatherChart = null;
let plansRequest = 0;

// Adding noon keeps the displayed calendar date from shifting to the day before.
function showDate(date) {
  return new Date(date + "T12:00:00").toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric"
  });
}

function addCell(row, text) {
  const cell = document.createElement("td");
  // textContent shows activity names as text, even if someone types HTML.
  cell.textContent = text;
  row.appendChild(cell);
}

function setDates() {
  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "America/New_York"
  });
  const lastDay = new Date(today + "T12:00:00Z");
  lastDay.setUTCDate(lastDay.getUTCDate() + 6);
  const input = document.getElementById("date");
  input.min = today;
  input.max = lastDay.toISOString().slice(0, 10);
}

function drawChart(daily) {
  const dates = [];
  for (let i = 0; i < daily.time.length; i++) {
    dates.push(showDate(daily.time[i]));
  }
  if (weatherChart) weatherChart.destroy();
  document.getElementById("chartArea").hidden = false;
  weatherChart = new Chart(document.getElementById("weatherChart"), {
    type: "bar",
    data: {
      labels: dates,
      datasets: [
        {
          label: "Daily high (°F)",
          data: daily.temperature_2m_max,
          backgroundColor: "#386f91"
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: { y: { title: { display: true, text: "Temperature (°F)" } } }
    }
  });
}

async function loadWeather() {
  const status = document.getElementById("weatherStatus");
  const button = document.getElementById("weatherButton");
  const rows = document.getElementById("weatherRows");
  button.disabled = true;
  status.textContent = "Loading the forecast...";
  rows.textContent = "";
  document.getElementById("chartArea").hidden = true;
  try {
    // Our server gets Open-Meteo's data. The browser only calls our own route.
    const response = await fetch("/weather");
    const data = await response.json();
    if (!response.ok) throw new Error(data.message);
    const daily = data.daily;
    for (let i = 0; i < daily.time.length; i++) {
      const row = document.createElement("tr");
      addCell(row, showDate(daily.time[i]));
      const high = daily.temperature_2m_max[i];
      const rain = daily.precipitation_probability_max[i];
      if (high === null) {
        addCell(row, "Not available");
      } else {
        addCell(row, high + " °F");
      }
      if (rain === null) {
        addCell(row, "Not available");
      } else {
        addCell(row, rain + "%");
      }
      rows.appendChild(row);
    }
    setDates();
    status.textContent = "Forecast loaded. Check again before heading outside.";
    if (typeof Chart !== "undefined") {
      drawChart(daily);
    } else {
      status.textContent =
        "Forecast loaded. The chart could not load, but the table is available.";
    }
  } catch (error) {
    status.textContent =
      error.message || "The forecast could not load. Please try again.";
  } finally {
    button.disabled = false;
  }
}

async function loadPlans() {
  plansRequest++;
  const request = plansRequest;
  // Only the latest request should update the table, status, and button.
  const status = document.getElementById("plansStatus");
  const button = document.getElementById("plansButton");
  const rows = document.getElementById("planRows");
  button.disabled = true;
  status.textContent = "Loading saved plans...";
  rows.textContent = "";
  try {
    const response = await fetch("/plans");
    const plans = await response.json();
    if (request !== plansRequest) return;
    if (!response.ok) throw new Error(plans.message);
    for (let i = 0; i < plans.length; i++) {
      const row = document.createElement("tr");
      addCell(row, showDate(plans[i].date));
      addCell(row, plans[i].activity);
      rows.appendChild(row);
    }
    if (plans.length === 0) {
      status.textContent = "No plans yet. Add the first one above.";
    } else {
      status.textContent = "Saved plans are up to date.";
    }
  } catch (error) {
    if (request === plansRequest) {
      status.textContent =
        error.message || "Saved plans could not load. Please try again.";
    }
  } finally {
    if (request === plansRequest) {
      button.disabled = false;
    }
  }
}

function showMessage(title, message, type) {
  if (typeof Swal !== "undefined") {
    Swal.fire({
      title: title,
      text: message,
      icon: type,
      confirmButtonColor: "#234d68"
    });
  } else {
    alert(title + ": " + message);
  }
}

async function savePlan(event) {
  event.preventDefault();
  const date = document.getElementById("date").value;
  const activity = document.getElementById("activity").value.trim();
  const status = document.getElementById("saveStatus");
  const button = document.getElementById("saveButton");
  if (!date || activity.length === 0 || activity.length > 80) {
    status.textContent =
      "Choose a date and enter an activity between 1 and 80 characters.";
    return;
  }
  button.disabled = true;
  status.textContent = "Saving your plan...";
  try {
    const response = await fetch("/plans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date: date, activity: activity })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message);
    document.getElementById("planForm").reset();
    status.textContent = "Your plan was saved.";
    showMessage(
      "Plan saved",
      "Your activity was added to the shared list.",
      "success"
    );
    // Reloading here lets the new plan show up without refreshing the whole page.
    await loadPlans();
  } catch (error) {
    status.textContent =
      error.message ||
      "The save could not be confirmed. Reload saved plans before trying again.";
    showMessage("Could not confirm save", status.textContent, "error");
  } finally {
    button.disabled = false;
  }
}

setDates();
loadWeather();
loadPlans();
