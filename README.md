# Raise Your Hand

**English** · [Русский](README.ru.md)

Raise Your Hand is a Foundry VTT 13 module that lets players signal that they want to speak. Hover over the **Raise Hand** hotbar macro, pick a request, and the module posts it to public chat with artwork and an optional sound.

<img src="docs/images/raise-hand-hotbar-menu.png" alt="The Raise Hand macro with four request types in its hover menu" width="370">

## What you can do

- **Build your own request menu.** Create as many request types as your table needs. Give each one a name, optional description, menu icon, chat artwork, and optional sound. Reorder the types to control how they appear in the shared **Raise Hand** macro.
- **Personalize requests for each player.** Assign different chat artwork and sounds to each player for each request type. For example, two players can choose **Urgent Request** from the same menu and post cards with different artwork and sounds. Each field falls back to the type’s default when left empty.

The module includes four ready-to-use requests: **Request to Speak**, **Urgent Request**, **Above the Table**, and **Back to the Game**. Players can click a chat card’s title or chevron to collapse or expand its description and artwork on their own client. The module supports English and Russian through Foundry’s language preference.

<img src="docs/images/request-to-speak-chat-card.png" alt="Request to Speak chat card showing a hand knocking with a door ring" width="300">
<img src="docs/images/urgent-request-chat-card.png" alt="Urgent Request chat card showing a boot breaking through a wooden door" width="300">

## Install

1. In Foundry’s Setup screen, open **Add-on Modules → Install Module**.
2. Paste this address into **Manifest URL** and click **Install**.

   ```text
   https://github.com/Turb0-DnD/RiseYourHand/releases/latest/download/module.json
   ```

3. Open your world and enable **Raise Your Hand** under **Manage Modules**.

## Add Raise Hand to your hotbar

1. **GM:** Enter the world with the module enabled. Foundry creates the **Raise Hand** macro in that world’s **Macros** directory.
2. **Each player:** Click the **Macros** tab (the **</>** icon in the sidebar), find **Raise Hand**, and drag it to a free numbered slot on the hotbar at the bottom of the screen.
3. **Hover over the hotbar slot** to open the menu. Hover over a request to read its description, then click the request to post it to public chat. Everyone at the table can see the card, and the GM can hand over the floor when appropriate.

<img src="docs/images/raise-hand-macros-directory.png" alt="The Macros sidebar tab with Raise Hand ready to drag into a hotbar slot" width="460">

## Configure request types

As GM, open **Game Settings → Configure Settings → Raise Your Hand → Configure requests**. In **General settings**, choose **Create a request type** or edit an existing entry. Use the up and down arrows to set the menu order.

Click **Apply and refresh macro** to save changes for the world. Players see the updated request list the next time they hover over **Raise Hand** in the slot they already set up.

![General settings with the request name, description, menu icon, chat artwork, and sound fields](docs/images/general-request-settings.png)

## Set up personal artwork and sound

Open **Personal settings** and choose a player. For each request, select **Personal artwork**, **Personal sound**, or both. The artwork preview shows what the selected player’s request will display in chat. **Reset to default** clears both overrides for that request.

Return to **General settings** and click **Apply and refresh macro** to save the changes. Foundry stores the settings separately for each world.

![Personal settings showing the artwork and sound fields for each request type](docs/images/personal-request-settings.png)

## Share a request preset between worlds

Use **Export settings** in **General settings** to save the request list as JSON. **Import settings** opens the same shared folder, `Data/raise-your-hand-presets`, by default. Choose a file, review the loaded list, then click **Apply and refresh macro** to replace the current list with the imported preset.

The JSON contains request types, their order, descriptions, and references to their default icons, artwork, and sounds. Personal overrides stay in their world. When transferring a preset to another Foundry installation, copy any custom media files it references as well.

## Audio credits

See [audio credits](storage/sounds/LICENSES.md) for attribution.
