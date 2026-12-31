const API_URL = "http://localhost:3000";
const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri"];
let areas = [];
let schedulesData = [];
let tasks = [];
let appErrors = {};
let selectedArea = localStorage.getItem("area") || "model-town-a";

function formatHour(hour) {
  hour = ((hour % 24) + 24) % 24;
  const suffix = hour >= 12 ? "pm" : "am";
  let displayHour = hour % 12;
  if (displayHour === 0) displayHour = 12;
  return displayHour + ":00 " + suffix;
}

function formatMinutes(total) {
  total = ((total % 1440) + 1440) % 1440;
  const hour = Math.floor(total / 60);
  const minute = total % 60;
  const suffix = hour >= 12 ? "pm" : "am";
  let displayHour = hour % 12;
  if (displayHour === 0) displayHour = 12;
  return displayHour + ":" + String(minute).padStart(2, "0") + " " + suffix;
}

function getDayIndex(date) {
  const day = date.getDay();
  return day >= 1 && day <= 5 ? day - 1 : 0;
}

function getOffHours(area, dayIndex) {
  const schedule = schedulesData.find(function (item) {
    return item.area === area && item.day === dayNames[dayIndex];
  });
  return schedule ? schedule.offHours : [];
}

function isPowerOn(area, dayIndex, hour) {
  return !getOffHours(area, dayIndex).includes(hour);
}

function showAppError(source, message) {
  appErrors[source] = message;
  const errorBox = document.getElementById("appError");
  if (errorBox) {
    errorBox.textContent = Object.values(appErrors).join(" ");
    errorBox.hidden = Object.keys(appErrors).length === 0;
  }
}

function hideAppError(source) {
  delete appErrors[source];
  const errorBox = document.getElementById("appError");
  if (errorBox) {
    errorBox.textContent = Object.values(appErrors).join(" ");
    errorBox.hidden = Object.keys(appErrors).length === 0;
  }
}

async function fetchJSON(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) {
    throw new Error("Request failed (" + response.status + ").");
  }
  if (response.status === 204) return null;
  return response.json();
}

function populateAreaSelects() {
  const areaSelect = document.getElementById("areaSelect");
  const compareSelect = document.getElementById("compareSelect");
  const options = areas.map(function (area) {
    return '<option value="' + area.id + '">' + area.name + "</option>";
  }).join("");

  if (areaSelect) {
    areaSelect.innerHTML = options;
    if (!areas.some(area => area.id === selectedArea)) {
      selectedArea = areas.length ? areas[0].id : "";
    }
    areaSelect.value = selectedArea;
  }

  if (compareSelect) {
    compareSelect.innerHTML = '<option value="">Select area to compare</option>' + options;
  }
}

function drawTodayStrip() {
  const strip = document.getElementById("hourStrip");
  if (!strip) return;
  strip.innerHTML = "";
  const now = new Date();
  for (let hour = 0; hour < 24; hour++) {
    const box = document.createElement("div");
    box.className = "hour-box";
    if (!isPowerOn(selectedArea, getDayIndex(now), hour)) box.classList.add("off");
    if (hour === now.getHours()) box.classList.add("now");
    box.title = formatHour(hour);
    strip.appendChild(box);
  }
}

function updateCountdown() {
  const title = document.getElementById("statusTitle");
  const text = document.getElementById("statusText");
  const countdown = document.getElementById("countdown");
  const icon = document.getElementById("statusIcon");
  if (!title || !countdown || !selectedArea) return;

  const now = new Date();
  const currentOn = isPowerOn(selectedArea, getDayIndex(now), now.getHours());
  const target = new Date(now);
  target.setMinutes(0, 0, 0);
  target.setHours(target.getHours() + 1);

  while (target.getTime() - now.getTime() < 48 * 60 * 60 * 1000 &&
    isPowerOn(selectedArea, getDayIndex(target), target.getHours()) === currentOn) {
    target.setHours(target.getHours() + 1);
  }

  const secondsLeft = Math.max(0, Math.floor((target - now) / 1000));
  title.textContent = currentOn ? "Power is ON" : "Power is OFF";
  icon.textContent = currentOn ? "💡" : "🕯️";
  text.textContent = currentOn
    ? "Next cut at " + formatHour(target.getHours())
    : "Power back at " + formatHour(target.getHours());
  countdown.textContent =
    String(Math.floor(secondsLeft / 3600)).padStart(2, "0") + ":" +
    String(Math.floor((secondsLeft % 3600) / 60)).padStart(2, "0") + ":" +
    String(secondsLeft % 60).padStart(2, "0");
}

function makeScheduleRow(area, dayIndex) {
  const row = document.createElement("div");
  row.className = "schedule-row";
  const name = document.createElement("span");
  name.className = "day-name";
  name.textContent = dayNames[dayIndex];
  row.appendChild(name);

  const strip = document.createElement("div");
  strip.className = "day-strip";
  const offHours = getOffHours(area, dayIndex);
  for (let hour = 0; hour < 24; hour++) {
    const box = document.createElement("div");
    box.className = "schedule-box";
    if (offHours.includes(hour)) box.classList.add("off");
    box.title = dayNames[dayIndex] + " " + formatHour(hour);
    strip.appendChild(box);
  }
  row.appendChild(strip);
  return row;
}

function drawWeeklySchedule() {
  const weekly = document.getElementById("weeklySchedule");
  if (!weekly || !selectedArea) return;
  weekly.innerHTML = "";
  const daySelect = document.getElementById("daySelect");
  dayNames.forEach(function (day, dayIndex) {
    if (!daySelect || daySelect.value === "all" || daySelect.value === day) {
      weekly.appendChild(makeScheduleRow(selectedArea, dayIndex));
    }
  });

  const offText = document.getElementById("offHoursText");
  if (offText) {
    offText.textContent = getOffHours(selectedArea, getDayIndex(new Date())).length +
      " hours off today";
  }
}

function drawCompareSchedule() {
  const compareSelect = document.getElementById("compareSelect");
  const box = document.getElementById("compareSchedule");
  const text = document.getElementById("compareText");
  if (!compareSelect || !box || !text) return;
  box.innerHTML = "";

  if (!compareSelect.value) {
    text.textContent = "";
    return;
  }
  if (compareSelect.value === selectedArea) {
    text.textContent = "Choose a different area to compare.";
    return;
  }

  dayNames.forEach(function (day, dayIndex) {
    box.appendChild(makeScheduleRow(compareSelect.value, dayIndex));
  });
  const selectedName = areas.find(area => area.id === selectedArea);
  const compareName = areas.find(area => area.id === compareSelect.value);
  text.textContent = "Comparing " + selectedName.name + " with " + compareName.name;
}

async function loadAreasAndSchedules() {
  try {
    areas = await fetchJSON(API_URL + "/areas");
    schedulesData = await fetchJSON(API_URL + "/schedules");
    populateAreaSelects();
    hideAppError("planner");
    drawTodayStrip();
    updateCountdown();
    drawWeeklySchedule();
    drawCompareSchedule();
  } catch (error) {
    showAppError("planner", "Could not load planner data. Start JSON Server with npm start, then refresh.");
    console.error("Could not load areas and schedules:", error);
  }
}

const darkBtn = document.getElementById("darkBtn");
if (localStorage.getItem("theme") === "dark") {
  document.body.classList.add("dark");
  if (darkBtn) darkBtn.textContent = "☀️ Light";
}
if (darkBtn) {
  darkBtn.addEventListener("click", function () {
    document.body.classList.toggle("dark");
    const isDark = document.body.classList.contains("dark");
    localStorage.setItem("theme", isDark ? "dark" : "light");
    darkBtn.textContent = isDark ? "☀️ Light" : "🌙 Dark";
  });
}

const areaSelect = document.getElementById("areaSelect");
if (areaSelect) {
  areaSelect.addEventListener("change", function () {
    selectedArea = areaSelect.value;
    localStorage.setItem("area", selectedArea);
    drawTodayStrip();
    updateCountdown();
    drawWeeklySchedule();
    drawCompareSchedule();
  });
}

const todayDate = document.getElementById("todayDate");
if (todayDate) {
  todayDate.textContent = new Date().toLocaleDateString("en-GB", {
    weekday: "long", day: "numeric", month: "long", year: "numeric"
  });
}

const compareSelect = document.getElementById("compareSelect");
if (compareSelect) {
  compareSelect.addEventListener("change", drawCompareSchedule);
}

const weekSelect = document.getElementById("weekSelect");
if (weekSelect) {
  weekSelect.addEventListener("change", function () {
    const weekLabel = document.getElementById("weekLabel");
    if (weekLabel) {
      weekLabel.textContent = weekSelect.value === "next-week"
        ? "Next week · repeating the same sample schedule"
        : "This week";
    }
  });
}

const daySelect = document.getElementById("daySelect");
if (daySelect) daySelect.addEventListener("change", drawWeeklySchedule);

function showToast(message, isError) {
  const toast = document.getElementById("toast");
  const toastText = document.getElementById("toastText");
  const toastTitle = document.getElementById("toastTitle");
  if (!toast || !toastText || !toastTitle) return;
  toastTitle.textContent = isError ? "Could not complete action" : "Planned";
  toastText.textContent = message;
  toast.classList.add("show");
}

function renderTasks() {
  const list = document.getElementById("taskList");
  if (!list) return;
  const search = document.getElementById("searchInput").value.trim().toLowerCase();
  const filter = document.getElementById("filterSelect").value;
  const shown = tasks
    .filter(task => task.name.toLowerCase().includes(search))
    .filter(function (task) {
      if (filter === "power") return task.needsPower;
      if (filter === "no-power") return !task.needsPower;
      if (filter === "done") return task.done;
      if (filter === "pending") return !task.done;
      return true;
    })
    .sort((a, b) => a.start - b.start);

  list.innerHTML = "";
  document.getElementById("emptyText").style.display = shown.length ? "none" : "block";
  shown.forEach(function (task) {
    const item = document.createElement("li");
    item.className = "task-item" + (task.done ? " done" : "");
    item.innerHTML =
      '<span class="task-dot' + (task.needsPower ? "" : " no-power") + '" aria-hidden="true"></span>' +
      '<input type="checkbox" ' + (task.done ? "checked" : "") +
      ' aria-label="Mark task as done">' +
      '<span class="task-name"></span>' +
      '<span class="task-time">' + formatMinutes(task.start) +
      " to " + formatMinutes(task.start + task.duration) + "</span>" +
      '<button class="delete-btn" type="button" aria-label="Delete task">Delete</button>';
    item.querySelector(".task-name").textContent = task.name;

    item.querySelector('input[type="checkbox"]').addEventListener("change", async function () {
      try {
        await fetchJSON(API_URL + "/tasks/" + encodeURIComponent(task.id), {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ done: this.checked })
        });
        task.done = this.checked;
        renderTasks();
        hideAppError("tasks");
      } catch (error) {
        this.checked = task.done;
        showToast("Task status was not saved. Check that JSON Server is running.", true);
        console.error("Could not update task:", error);
      }
    });

    item.querySelector(".delete-btn").addEventListener("click", async function () {
      try {
        await fetchJSON(API_URL + "/tasks/" + encodeURIComponent(task.id), { method: "DELETE" });
        tasks = tasks.filter(current => current.id !== task.id);
        renderTasks();
        hideAppError("tasks");
      } catch (error) {
        showToast("Task was not deleted. Check that JSON Server is running.", true);
        console.error("Could not delete task:", error);
      }
    });
    list.appendChild(item);
  });
}

async function loadTasks() {
  try {
    tasks = await fetchJSON(API_URL + "/tasks");
    renderTasks();
    hideAppError("tasks");
  } catch (error) {
    showAppError("tasks", "Could not load tasks. Start JSON Server with npm start, then refresh.");
    console.error("Could not load tasks:", error);
  }
}

function findBestSlot(needsPower, duration) {
  const now = new Date();
  let start = Math.ceil((now.getHours() * 60 + now.getMinutes()) / 15) * 15;
  for (let minute = start; minute + duration <= 1440; minute += 15) {
    if (!needsPower) return minute;
    let available = true;
    for (let checkMinute = minute; checkMinute < minute + duration; checkMinute += 15) {
      if (!isPowerOn(selectedArea, getDayIndex(now), Math.floor(checkMinute / 60))) {
        available = false;
        break;
      }
    }
    if (available) return minute;
  }
  return -1;
}

function updateBestSlot() {
  const box = document.getElementById("bestSlot");
  if (!box) return -1;
  const needsPower = document.getElementById("needsPower").value === "yes";
  const duration = Number(document.getElementById("duration").value);
  if (!Number.isInteger(duration) || duration < 5 || duration > 720) {
    box.textContent = "Choose a duration between 5 and 720 minutes.";
    return -1;
  }
  const start = findBestSlot(needsPower, duration);
  if (start < 0) {
    box.textContent = "No suitable slot remains today. Try again tomorrow.";
    return -1;
  }
  box.innerHTML = "Best slot: <strong>" + formatMinutes(start) +
    " to " + formatMinutes(start + duration) + "</strong>" +
    (needsPower ? " (power on)" : " (any time)");
  return start;
}

const taskModal = document.getElementById("taskModal");
function closeModal() {
  if (taskModal) taskModal.classList.remove("open");
}

if (taskModal) {
  document.getElementById("addTaskBtn").addEventListener("click", function () {
    taskModal.classList.add("open");
    updateBestSlot();
    document.getElementById("taskName").focus();
  });
  document.getElementById("closeModal").addEventListener("click", closeModal);
  document.getElementById("cancelBtn").addEventListener("click", closeModal);
  taskModal.addEventListener("click", function (event) {
    if (event.target === taskModal) closeModal();
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") closeModal();
  });
  document.getElementById("needsPower").addEventListener("change", updateBestSlot);
  document.getElementById("duration").addEventListener("input", updateBestSlot);
  document.getElementById("searchInput").addEventListener("input", renderTasks);
  document.getElementById("filterSelect").addEventListener("change", renderTasks);
  document.getElementById("taskForm").addEventListener("submit", async function (event) {
    event.preventDefault();
    const name = document.getElementById("taskName").value.trim();
    const needsPower = document.getElementById("needsPower").value === "yes";
    const duration = Number(document.getElementById("duration").value);
    if (!name || !Number.isInteger(duration) || duration < 5 || duration > 720) {
      document.getElementById("taskName").setCustomValidity(name ? "" : "Enter a task name.");
      this.reportValidity();
      return;
    }
    document.getElementById("taskName").setCustomValidity("");
    const start = updateBestSlot();
    if (start < 0) {
      showToast("No suitable slot remains today. Try again tomorrow.", true);
      return;
    }
    const newTask = {
      name: name,
      needsPower: needsPower,
      start: start,
      duration: duration,
      done: false
    };

    try {
      const savedTask = await fetchJSON(API_URL + "/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newTask)
      });
      tasks.push(savedTask);
      renderTasks();
      closeModal();
      this.reset();
      document.getElementById("duration").value = 45;
      showToast(name + " added at " + formatMinutes(start) + ".");
      hideAppError("tasks");
    } catch (error) {
      showToast("Task was not saved. Check that JSON Server is running.", true);
      console.error("Could not add task:", error);
    }
  });
  document.getElementById("closeToast").addEventListener("click", function () {
    document.getElementById("toast").classList.remove("show");
  });
}

loadAreasAndSchedules();
if (document.getElementById("taskList")) loadTasks();
drawTodayStrip();
updateCountdown();
drawWeeklySchedule();
renderTasks();
setInterval(updateCountdown, 1000);
