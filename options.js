var savedState = {};
let saving = false;
const message = document.querySelector("#message");
const settingsJson = document.querySelector("#settingsJson");

function currentState() {
  return {
    maxLifetime: document.querySelector("#maxLifetime").value,
    exceptions: document.querySelector("#exceptions").value,
    localStorageMaxLifetime: document.querySelector("#localStorageMaxLifetime").value,
    localStorageExceptions: document.querySelector("#localStorageExceptions").value,
  };
}

function hasChanges() {
  const current = currentState();
  return (
    current.maxLifetime !== savedState.maxLifetime ||
    current.exceptions !== savedState.exceptions ||
    current.localStorageMaxLifetime !== savedState.localStorageMaxLifetime ||
    current.localStorageExceptions !== savedState.localStorageExceptions
  );
}

function updateSaveButton() {
  document.querySelector("#saveButton").disabled = saving || !hasChanges();
}

function settingsFromForm(state) {
  const splitList = (value) => value.trim() ? value.trim().split(/\s+/) : [];
  return {
    maxLifetime: state.maxLifetime,
    exceptions: splitList(state.exceptions),
    localStorageMaxLifetime: state.localStorageMaxLifetime,
    localStorageExceptions: splitList(state.localStorageExceptions)
  };
}

async function saveOptions(e) {
  e.preventDefault();
  if (saving) return;

  const state = currentState();
  saving = true;
  updateSaveButton();
  try {
    await browser.storage.sync.set(settingsFromForm(state));
    savedState = state;
    message.textContent = hasChanges() ? "New changes are still unsaved." : "Settings saved.";
  } catch {
    message.textContent = "Could not save settings. Please try again.";
  } finally {
    saving = false;
    updateSaveButton();
  }
}

function exportSettings(listsOnly) {
  if (!listsOnly && !document.querySelector("form").reportValidity()) return;
  const settings = settingsFromForm(currentState());
  const {exceptions, localStorageExceptions} = settings;
  const data = listsOnly ? {exceptions, localStorageExceptions} : settings;
  settingsJson.value = JSON.stringify(data, null, 2);
  settingsJson.focus();
  settingsJson.select();
  message.textContent = "JSON ready to copy.";
}

function importSettings() {
  try {
    const data = JSON.parse(settingsJson.value);
    if (!data || typeof data !== "object" || Array.isArray(data) || !Object.keys(data).length)
      throw new Error();

    // Validate the whole backup before changing even one field.
    const settings = settingsFromForm(currentState());
    const changes = Object.entries(data).map(([key, value]) => {
      if (!Object.hasOwn(settings, key)) throw new Error();
      const field = document.getElementById(key);
      if (Array.isArray(settings[key])) {
        if (!Array.isArray(value) ||
            !value.every(item => typeof item === "string" && !/\s/.test(item.trim())))
          throw new Error();
        return [field, value.map(item => item.trim()).filter(Boolean).join("\n")];
      }

      if (typeof value !== "number" && typeof value !== "string") throw new Error();
      const input = field.cloneNode();
      input.value = value;
      if ((value !== "" && input.value === "") || !input.validity.valid) throw new Error();
      return [field, input.value];
    });

    changes.forEach(([field, value]) => { field.value = value; });
  } catch {
    message.textContent = "Invalid settings JSON. No changes made.";
    return;
  }
  updateSaveButton();
  message.textContent = hasChanges() ? "Review the changes above before saving." : "Settings unchanged.";
}

function restoreOptions() {
  function setCurrentChoice(storageSettings) {
    document.querySelector("#maxLifetime").value = storageSettings.maxLifetime || "168";
    document.querySelector("#localStorageMaxLifetime").value = storageSettings.localStorageMaxLifetime || "24";

    if (storageSettings.exceptions)
      document.querySelector("#exceptions").value = storageSettings.exceptions.join("\n");

    if (storageSettings.localStorageExceptions)
      document.querySelector("#localStorageExceptions").value = storageSettings.localStorageExceptions.join("\n");

    savedState = currentState();
    updateSaveButton();
    document.querySelector("#transfer").disabled = false;
  }

  function onError(error) {
    message.textContent = "Could not load settings. Reload the page to try again.";
    console.log(`Error: ${error}`);
  }

  browser.storage.sync.get().then(setCurrentChoice, onError);
}

document.addEventListener("DOMContentLoaded", restoreOptions);
document.querySelector("form").addEventListener("submit", saveOptions);
document.querySelector("#exportAll").addEventListener("click", () => exportSettings(false));
document.querySelector("#exportLists").addEventListener("click", () => exportSettings(true));
document.querySelector("#importSettings").addEventListener("click", importSettings);
document.querySelector("#maxLifetime").addEventListener("input", updateSaveButton);
document.querySelector("#exceptions").addEventListener("input", updateSaveButton);
document.querySelector("#localStorageMaxLifetime").addEventListener("input", updateSaveButton);
document.querySelector("#localStorageExceptions").addEventListener("input", updateSaveButton);
