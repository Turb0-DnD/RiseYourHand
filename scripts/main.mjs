import {
  chatArt, chatSound, configuration, defaults, element, ID, MACRO_ICON, MACRO_NAME,
  requestText, requestTextKey, t
} from "./data.mjs";
import { RequestSettings } from "./settings.mjs";

let menu;
let anchor;
let pointerOutside;

Hooks.once("init", () => {
  game.settings.register(ID, "configuration", {
    scope: "world",
    config: false,
    type: Object,
    default: defaults(),
    onChange: closeMenu
  });
  game.settings.registerMenu(ID, "settings", {
    name: "Raise Your Hand",
    label: t("Configure"),
    icon: "fa-solid fa-hand",
    type: RequestSettings,
    restricted: true
  });
});

Hooks.on("renderHotbar", (_app, html) => {
  closeMenu();
  for (const slot of html.querySelectorAll(".slot[data-slot]")) {
    const macro = game.macros.get(game.user.hotbar[slot.dataset.slot]);
    if (macro?.getFlag(ID, "requestMenu")) slot.dataset.tooltipText = t("MacroHint");
  }
});

Hooks.on("renderChatMessageHTML", (message, html) => {
  const summary = html.querySelector(".ryh-chat > summary");
  if (!summary) return;
  summary.dataset.tooltipText = t("Toggle");
  const keys = message.getFlag(ID, "textKeys");
  if (keys?.name) summary.querySelector("strong").textContent = t(keys.name);
  const description = html.querySelector(".ryh-chat-description");
  if (keys?.description && description) description.textContent = t(keys.description);
});
Hooks.once("ready", () => {
  document.addEventListener("pointerover", openFromSlot);
  document.addEventListener("pointermove", trackPointer);
  document.documentElement.addEventListener("pointerleave", closeMenu);
  document.addEventListener("pointerdown", event => {
    if (menu && !menu.contains(event.target) && !anchor.contains(event.target)) closeMenu();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeMenu();
  });
  window.addEventListener("blur", closeMenu);
  window.addEventListener("resize", closeMenu);

  if (game.users.activeGM?.id === game.user.id) {
    ensureRequestMacro().catch(error => {
      console.error(ID, error);
      ui.notifications.error(t("MacroError"));
    });
  }
});

async function ensureRequestMacro() {
  const macro = game.macros.find(macro => macro.getFlag(ID, "requestMenu"));
  if (macro) {
    if (macro.img === "icons/svg/card-hand.svg") await macro.update({ img: MACRO_ICON });
    return;
  }
  await Macro.create({
    name: MACRO_NAME,
    type: "script",
    img: MACRO_ICON,
    command: "void 0;",
    ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER },
    flags: { [ID]: { requestMenu: true } }
  });
}

function openFromSlot(event) {
  if (event.pointerType === "touch" || !(event.target instanceof Element)) return;
  const slot = event.target.closest("#hotbar #action-bar .slot[data-slot]");
  if (!slot || slot === anchor) return;
  const macro = game.macros.get(game.user.hotbar[slot.dataset.slot]);
  if (!macro?.getFlag(ID, "requestMenu")) return;
  const { types } = configuration();
  if (!types.length) return;

  closeMenu();
  game.tooltip.deactivate();
  anchor = slot;
  const rect = slot.getBoundingClientRect();
  const width = document.documentElement.clientWidth;
  const height = document.documentElement.clientHeight;
  const opensDown = (rect.top + rect.bottom) / 2 < height / 2;
  const alignsLeft = (rect.left + rect.right) / 2 < width / 2;

  menu = element("div", { class: "ryh-menu", role: "group", "aria-label": t("Menu") });
  const availableHeight = opensDown ? height - rect.bottom : rect.top;
  const availableWidth = alignsLeft ? width - rect.left : rect.right;
  menu.style.maxHeight = `${availableHeight}px`;
  menu.style.maxWidth = `${availableWidth}px`;
  menu.style[opensDown ? "top" : "bottom"] = `${opensDown ? rect.bottom : height - rect.top}px`;
  menu.style[alignsLeft ? "left" : "right"] = `${alignsLeft ? rect.left : width - rect.right}px`;

  for (const type of types) {
    const row = element("button", { type: "button", class: "ryh-menu-row" },
      element("img", { src: type.icon, alt: "" }), element("span", {}, requestText(type, "name")));
    const description = requestText(type, "description");
    if (description) row.dataset.tooltipText = description;
    row.addEventListener("click", () => {
      closeMenu();
      publish(type.id).catch(error => {
        console.error(ID, error);
        ui.notifications.error(t("SendError"));
      });
    });
    menu.append(row);
  }
  document.body.append(menu);
  setTimeout(() => {
    if (anchor === slot) game.tooltip.deactivate();
  }, 0);
}

function trackPointer(event) {
  if (!menu) return;
  if (anchor.isConnected && (anchor.contains(event.target) || menu.contains(event.target))) {
    clearTimeout(pointerOutside);
    pointerOutside = undefined;
    return;
  }
  pointerOutside ??= setTimeout(closeMenu, 100);
}

function closeMenu() {
  clearTimeout(pointerOutside);
  pointerOutside = undefined;
  menu?.remove();
  menu = undefined;
  anchor = undefined;
}

async function publish(typeId) {
  const config = configuration();
  const type = config.types.find(entry => entry.id === typeId);
  if (!type) return;

  const card = element("details", { class: "ryh-chat", open: "" },
    element("summary", {}, element("strong", {}, requestText(type, "name"))));
  const body = element("div", { class: "ryh-chat-body" });
  if (type.description) body.append(element("p", { class: "ryh-chat-description" }, requestText(type, "description")));
  body.append(element("img", { src: chatArt(config, game.user.id, type), alt: "" }));
  card.append(body);
  await ChatMessage.create({
    author: game.user.id,
    speaker: ChatMessage.getSpeaker(),
    whisper: [],
    blind: false,
    sound: chatSound(config, game.user.id, type) || null,
    flags: { [ID]: { textKeys: {
      name: requestTextKey(type, "name"),
      description: requestTextKey(type, "description")
    } } },
    content: card.outerHTML
  });
}
