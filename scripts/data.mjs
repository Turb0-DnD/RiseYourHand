export const ID = "raise-your-hand";
export const MACRO_NAME = "Raise Hand";
export const MACRO_ICON = `modules/${ID}/storage/art/icon-macro.webp`;
const SOUNDS = `modules/${ID}/storage/sounds`;
export const ART_DIRECTORY = `modules/${ID}/storage/art`;
const FORMAT_VERSION = 1;
const REQUEST_MEDIA = {
  icon: `${ART_DIRECTORY}/icon-request.webp`,
  art: `${ART_DIRECTORY}/chat-request.webp`,
  sound: `${SOUNDS}/Request.wav`
};
export function t(key, data) {
  const fullKey = `RYH.${key}`;
  return data ? game.i18n.format(fullKey, data) : game.i18n.localize(fullKey);
}

export function newType() {
  return { id: foundry.utils.randomID(), name: "", description: "", ...REQUEST_MEDIA };
}

export function defaults() {
  return {
    types: [
      { id: "ordinary", name: "Заявка", description: "Хочу взять слово после текущего обсуждения.", ...REQUEST_MEDIA },
      { id: "urgent", name: "Врыв", description: "Хочу срочно взять слово.", icon: `${ART_DIRECTORY}/icon-rush.webp`, art: `${ART_DIRECTORY}/chat-rush.webp`, sound: `${SOUNDS}/Rush.wav` },
      { id: "out-of-game", name: "Вне игры", description: "Хочу обсудить вопрос над столом.", icon: `${ART_DIRECTORY}/icon-game-out.webp`, art: `${ART_DIRECTORY}/chat-game-out.webp`, sound: `${SOUNDS}/GameOut.wav` },
      { id: "in-game", name: "В игре", description: "Внеигровое обсуждение закончено. Возвращаемся в игру.", icon: `${ART_DIRECTORY}/icon-game-in.webp`, art: `${ART_DIRECTORY}/chat-game-in.webp`, sound: `${SOUNDS}/GameIn.wav` }
    ],
    playerArt: {},
    playerSounds: {}
  };
}

export function configuration() {
  return game.settings.get(ID, "configuration");
}

function standardType(type) {
  return defaults().types.find(entry => entry.id === (type.preset ?? type.id));
}

export function requestTextKey(type, field) {
  const standard = standardType(type);
  return standard && type[field] === standard[field] ? `Defaults.${standard.id}.${field}` : null;
}

export function requestText(type, field) {
  const key = requestTextKey(type, field);
  return key ? t(key) : type[field];
}

export function chatArt(config, userId, type) {
  return config.playerArt[userId]?.[type.id] || type.art;
}

export function chatSound(config, userId, type) {
  return config.playerSounds?.[userId]?.[type.id] || type.sound || "";
}

export function imagePath(value, label) {
  return mediaPath(value, label);
}

export function soundPath(value, label) {
  if (typeof value === "string" && !value.trim()) return "";
  const path = mediaPath(value, label);
  if (!foundry.audio.AudioHelper.hasAudioExtension(path)) {
    throw new Error(t("InvalidAudio", { label }));
  }
  return path;
}

function mediaPath(value, label) {
  if (typeof value !== "string" || !value.trim() || /[\u0000-\u001f]/u.test(value)) {
    throw new Error(t("RequiredPath", { label }));
  }
  const path = value.trim();
  const url = new URL(path, document.baseURI);
  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error(t("InvalidPath", { label }));
  }
  return path;
}

export function validateType(type) {
  if (typeof type?.name !== "string" || !type.name.trim()) {
    throw new Error(t("RequiredName"));
  }
  const description = type.description ?? "";
  if (typeof description !== "string") throw new Error(t("InvalidDescription"));
  const standard = standardType(type);
  return {
    ...(standard ? { preset: standard.id } : {}),
    name: type.name.trim(),
    description: description.trim(),
    icon: imagePath(type.icon, t("Icon")),
    art: imagePath(type.art, t("Art")),
    sound: soundPath(type.sound ?? "", t("Sound"))
  };
}

export function exportTypes(types) {
  return JSON.stringify({
    version: FORMAT_VERSION,
    types: types.map(type => ({ id: type.id, ...validateType(type) }))
  }, null, 2);
}

export function importTypes(json, currentTypes) {
  let data;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error(t("InvalidJson"));
  }
  if (data?.version !== FORMAT_VERSION || !Array.isArray(data.types)) {
    throw new Error(t("InvalidPreset"));
  }
  const usedIds = new Set();
  const currentIds = new Set(currentTypes.map(type => type.id));
  return data.types.map((type, index) => {
    try {
      const imported = validateType(type);
      const incomingId = typeof type.id === "string"
        && (/^[A-Za-z0-9]{16}$/.test(type.id) || standardType({ id: type.id }))
        ? type.id : undefined;
      const match = currentTypes.find(entry => !usedIds.has(entry.id) && entry.id === incomingId)
        ?? (!incomingId ? currentTypes.find(entry => !usedIds.has(entry.id) && entry.name === imported.name) : undefined);
      const id = match?.id
        ?? (incomingId && !usedIds.has(incomingId) && !currentIds.has(incomingId) ? incomingId : foundry.utils.randomID());
      usedIds.add(id);
      return { id, ...imported };
    } catch (error) {
      throw new Error(t("InvalidType", { number: index + 1, message: error.message }));
    }
  });
}

export function element(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}
