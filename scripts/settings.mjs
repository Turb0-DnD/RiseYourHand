import {
  ART_DIRECTORY, chatArt, configuration, element, exportTypes, ID, imagePath, importTypes,
  newType, requestText, soundPath, t, validateType
} from "./data.mjs";

const { ApplicationV2, DialogV2 } = foundry.applications.api;
const { FilePicker } = foundry.applications.apps;
const PRESETS_DIRECTORY = "raise-your-hand-presets";

async function ensurePresetsDirectory() {
  const { dirs } = await FilePicker.browse("data", "");
  if (dirs.includes(PRESETS_DIRECTORY)) return;
  try {
    await FilePicker.createDirectory("data", PRESETS_DIRECTORY);
  } catch (error) {
    // Another GM may have created the directory after the first browse.
    const updated = await FilePicker.browse("data", "");
    if (!updated.dirs.includes(PRESETS_DIRECTORY)) throw error;
  }
}

function button(label, action, attributes = {}) {
  const control = element("button", { type: "button", ...attributes }, label);
  if (attributes["aria-label"]) control.dataset.tooltipText = attributes["aria-label"];
  control.addEventListener("click", action);
  return control;
}

function input(value, onChange, attributes = {}, tag = "input") {
  const control = element(tag, attributes);
  control.value = value;
  control.addEventListener("input", () => onChange(control.value));
  return control;
}

function field(label, control) {
  return element("label", { class: "ryh-field" }, element("span", {}, label), control);
}

function mediaField(label, value, onChange, type = "image") {
  const path = input(value, onChange, { type: "text", "aria-label": label });
  const choose = button(t("Choose"), () => {
    const picker = new FilePicker({
      type,
      current: type === "image" ? ART_DIRECTORY : path.value,
      callback: selected => {
        path.value = selected;
        onChange(selected);
      }
    });
    picker.render(true);
  }, { "aria-label": t("ChooseFile", { label }) });
  return element("div", { class: "ryh-image-field" }, field(label, path), choose);
}

function saveOverrides(overridesByPlayer, types, validate, label) {
  const entries = Object.entries(overridesByPlayer ?? {}).map(([playerId, overrides]) => {
    const records = types.filter(type => overrides[type.id]).map(type => [
      type.id, validate(overrides[type.id], `${label} · ${type.name}`)
    ]);
    return [playerId, records];
  });
  return Object.fromEntries(entries.filter(([, records]) => records.length)
    .map(([playerId, records]) => [playerId, Object.fromEntries(records)]));
}

export class RequestSettings extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "ryh-settings",
    tag: "section",
    classes: ["ryh-settings"],
    position: { width: 660, height: 650 },
    window: { title: "Raise Your Hand", resizable: true }
  };

  #draft;
  #saved;
  #panel;
  #tab = "types";
  #playerId;
  #saving = false;
  #confirmingClose = false;

  async _renderHTML() {
    if (!this.#draft) this.#loadSaved();
    this.#panel = element("div", { class: "ryh-settings-panel" });
    this.#refresh();
    return this.#panel;
  }

  _replaceHTML(result, content) {
    content.replaceChildren(result);
  }

  #loadSaved() {
    this.#saved = foundry.utils.deepClone(configuration());
    this.#draft = foundry.utils.deepClone(this.#saved);
  }

  #hasChanges() {
    if (!this.#draft) return false;
    const equal = foundry.utils.objectsEqual;
    const { types } = this.#draft;
    if (types.length !== this.#saved.types.length
      || types.some((type, index) => !equal(type, this.#saved.types[index]))) return true;

    return ["playerArt", "playerSounds"].some(key => {
      const current = saveOverrides(this.#draft[key], types, value => value);
      const saved = saveOverrides(this.#saved[key], types, value => value);
      return !equal(current, saved);
    });
  }

  async close(options = {}) {
    if (this.#saving || this.#confirmingClose) return this;
    if (this.#hasChanges()) {
      this.#confirmingClose = true;
      try {
        const action = await DialogV2.wait({
          window: { title: t("UnsavedTitle") },
          content: element("p", {}, t("UnsavedMessage")).outerHTML,
          modal: true,
          buttons: [
            { action: "apply", label: t("ApplyChanges") },
            { action: "discard", label: t("DiscardChanges") },
            { action: "continue", label: t("ContinueEditing"), default: true }
          ]
        });
        if (action === "apply") await this.#save();
        else if (action !== "discard") return this;
      } catch (error) {
        ui.notifications.error(error.message);
        return this;
      } finally {
        this.#confirmingClose = false;
      }
    }

    const closed = await super.close(options);
    this.#draft = undefined;
    this.#saved = undefined;
    return closed;
  }

  #refresh() {
    const tabs = element("nav", { class: "ryh-settings-tabs", role: "tablist", "aria-label": t("Settings") });
    const sections = [["types", t("General")], ["players", t("Personal")]];
    for (const [index, [id, label]] of sections.entries()) {
      const select = id => {
        this.#tab = id;
        this.#refresh();
        this.#panel.querySelector(`#ryh-tab-${id}`).focus();
      };
      const selected = this.#tab === id;
      const tab = button(label, () => select(id), {
        id: `ryh-tab-${id}`,
        role: "tab",
        "aria-selected": String(selected),
        "aria-controls": "ryh-settings-tabpanel",
        tabindex: selected ? "0" : "-1"
      });
      tab.addEventListener("keydown", event => {
        const next = {
          ArrowLeft: (index + sections.length - 1) % sections.length,
          ArrowRight: (index + 1) % sections.length,
          Home: 0,
          End: sections.length - 1
        }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        select(sections[next][0]);
      });
      tabs.append(tab);
    }

    const body = element("div", { class: "ryh-settings-body" });
    const panel = element("section", { class: "ryh-settings-tabpanel", role: "tabpanel",
      id: "ryh-settings-tabpanel", "aria-labelledby": `ryh-tab-${this.#tab}` });
    if (this.#tab === "types") {
      const apply = button(t("Apply"),
        event => this.#run(event.currentTarget, () => this.#save()), { class: "ryh-save" });
      body.classList.add("ryh-types-body");
      panel.append(this.#typeActions(apply));
      this.#renderTypes(body);
    } else this.#renderPlayers(body);
    panel.append(body);

    this.#panel.replaceChildren(tabs, panel);
  }

  #typeActions(apply) {
    const create = button(t("Create"), () => {
      this.#draft.types.push(newType());
      this.#refresh();
      const fields = this.#panel.querySelectorAll(".ryh-type-name");
      fields[fields.length - 1]?.focus();
    }, { class: "ryh-create" });
    create.prepend(element("i", { class: "fa-solid fa-plus", "aria-hidden": "true" }));
    return element("div", { class: "ryh-type-actions" },
      element("div", { class: "ryh-settings-toolbar" },
        button(t("Export"), event => this.#run(event.currentTarget, () => this.#export())),
        button(t("Import"), event => this.#run(event.currentTarget, () => this.#openImport()))),
      element("div", { class: "ryh-edit-actions" }, create, apply));
  }

  #renderTypes(body) {
    for (const [index, type] of this.#draft.types.entries()) {
      const move = (offset) => {
        this.#draft.types.splice(index, 1);
        this.#draft.types.splice(index + offset, 0, type);
        this.#refresh();
      };
      const up = button("↑", () => move(-1), { "aria-label": t("Up") });
      const down = button("↓", () => move(1), { "aria-label": t("Down") });
      up.disabled = index === 0;
      down.disabled = index === this.#draft.types.length - 1;
      const remove = button(t("Delete"), () => {
        this.#draft.types.splice(index, 1);
        for (const overrides of Object.values(this.#draft.playerArt)) delete overrides[type.id];
        for (const overrides of Object.values(this.#draft.playerSounds ?? {})) delete overrides[type.id];
        this.#refresh();
      }, { class: "ryh-delete" });

      body.append(element("section", { class: "ryh-settings-entry" },
        element("div", { class: "ryh-type-header" },
          field(t("Name"), input(requestText(type, "name"), value => type.name = value, { class: "ryh-type-name" })),
          up, down, remove),
        field(t("Description"), input(requestText(type, "description") ?? "", value => type.description = value, { rows: "2" }, "textarea")),
        mediaField(t("Icon"), type.icon, value => type.icon = value),
        mediaField(t("Art"), type.art, value => type.art = value),
        mediaField(t("Sound"), type.sound ?? "", value => type.sound = value, "audio")));
    }
  }

  #renderPlayers(body) {
    const players = game.users.filter(user => !user.isGM);
    if (!players.length) {
      body.append(element("p", {}, t("NoPlayers")));
      return;
    }
    if (!players.some(user => user.id === this.#playerId)) this.#playerId = players[0].id;
    const playerId = this.#playerId;
    const select = element("select", {}, ...players.map(user => element("option", { value: user.id }, user.name)));
    select.value = playerId;
    select.addEventListener("change", () => {
      this.#playerId = select.value;
      this.#refresh();
    });
    body.append(field(t("Player"), select));
    if (!this.#draft.types.length) body.append(element("p", {}, t("NoTypes")));

    for (const type of this.#draft.types) {
      const preview = element("img", { class: "ryh-art-preview", alt: "" });
      const setPreview = () => {
        try {
          preview.src = imagePath(chatArt(this.#draft, playerId, type), t("Art"));
        } catch {
          preview.removeAttribute("src");
        }
      };
      const update = (value) => {
        const overrides = this.#draft.playerArt[playerId] ??= {};
        if (value.trim()) overrides[type.id] = value;
        else delete overrides[type.id];
        setPreview();
      };
      setPreview();
      const updateSound = (value) => {
        const sounds = this.#draft.playerSounds ??= {};
        const overrides = sounds[playerId] ??= {};
        if (value.trim()) overrides[type.id] = value;
        else delete overrides[type.id];
      };
      const artField = mediaField(t("PlayerArt"), this.#draft.playerArt[playerId]?.[type.id] ?? "", update);
      const soundField = mediaField(t("PlayerSound"), this.#draft.playerSounds?.[playerId]?.[type.id] ?? "", updateSound, "audio");
      const reset = button(t("Reset"), () => {
        update("");
        updateSound("");
        artField.querySelector("input").value = "";
        soundField.querySelector("input").value = "";
      }, { "aria-label": t("ResetHint") });
      body.append(element("section", { class: "ryh-settings-entry ryh-player-entry" },
        preview,
        element("div", { class: "ryh-player-fields" },
          element("div", { class: "ryh-player-header" },
            element("strong", {}, requestText(type, "name") || t("Untitled")), reset),
          artField, soundField)));
    }
  }

  async #save() {
    if (this.#saving) return;
    const types = this.#draft.types.map(type => ({ id: type.id, ...validateType(type) }));
    const playerArt = saveOverrides(this.#draft.playerArt, types, imagePath, t("PlayerArt"));
    const playerSounds = saveOverrides(this.#draft.playerSounds, types, soundPath, t("PlayerSound"));
    this.#saving = true;
    this.#panel.inert = true;
    try {
      await game.settings.set(ID, "configuration", { types, playerArt, playerSounds });
      this.#loadSaved();
      this.#refresh();
      ui.notifications.info(t("Saved"));
    } finally {
      this.#panel.inert = false;
      this.#saving = false;
    }
  }

  async #export() {
    const content = exportTypes(this.#draft.types);
    await ensurePresetsDirectory();
    const picker = new FilePicker({
      type: "folder",
      current: PRESETS_DIRECTORY,
      window: { title: t("ExportLocation") },
      callback: (directory, selectedPicker) => {
        this.#saveExport(directory, selectedPicker.activeSource, selectedPicker.source.bucket, content)
          .catch(error => ui.notifications.error(error.message));
      }
    });
    await picker.render(true);
  }

  async #saveExport(directory, source, bucket, content) {
    if (!["data", "s3"].includes(source)) throw new Error(t("InvalidFolder"));
    const folderLabel = source === "data" ? `Data/${directory}` : `${bucket}/${directory}`;
    const stamp = new Date().toISOString().slice(0, 19).replaceAll(":", "-");
    const nameInput = element("input", { name: "filename", type: "text", required: "",
      value: `${game.world.id}-${stamp}.json` });
    const entry = await DialogV2.input({
      window: { title: t("ExportTitle") },
      content: element("div", {}, element("p", {}, folderLabel), field(t("Filename"), nameInput)).outerHTML,
      ok: { label: t("SaveJson") },
      rejectClose: false
    });
    if (!entry) return;
    const name = entry.filename.trim().replace(/\.json$/i, "").trim();
    if (!name || /^\.+$/u.test(name) || /[<>:"/\\|?*#%\u0000-\u001f]/u.test(name)) {
      throw new Error(t("InvalidFilename"));
    }
    const filename = `${name}.json`;
    const options = bucket ? { bucket } : {};
    const { files } = await FilePicker.browse(source, directory, { ...options, extensions: [".json"] });
    const filePath = encodeURIComponent(filename).toLowerCase();
    if (files.some(path => path.split("/").at(-1).toLowerCase() === filePath
      || path.split("/").at(-1).toLowerCase() === filename.toLowerCase())) {
      throw new Error(t("Exists"));
    }
    const file = new File([content], filename, { type: "application/json" });
    const result = await FilePicker.upload(source, directory, file, options, { notify: false });
    if (!result?.path) throw new Error(t("ExportFailed"));
    ui.notifications.info(t("Exported", { path: `${folderLabel}/${filename}` }));
  }

  async #openImport() {
    await ensurePresetsDirectory();
    const picker = new FilePicker({
      type: "text",
      current: PRESETS_DIRECTORY,
      callback: async path => {
        try {
          if (!/\.json$/i.test(path)) throw new Error(t("SelectJson"));
          const response = await fetch(foundry.utils.getRoute(path));
          if (!response.ok) throw new Error(t("ReadFailed", { status: response.status }));
          this.#import(await response.text());
        } catch (error) {
          ui.notifications.error(error.message);
        }
      }
    });
    await picker.render(true);
  }

  #import(json) {
    this.#draft.types = importTypes(json, this.#draft.types);
    this.#tab = "types";
    this.#refresh();
    ui.notifications.info(t("Imported"));
  }

  async #run(control, action) {
    control.disabled = true;
    try {
      await action();
    } catch (error) {
      ui.notifications.error(error.message);
    } finally {
      control.disabled = false;
    }
  }
}
