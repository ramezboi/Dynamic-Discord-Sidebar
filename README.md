# Dynamic Discord Sidebar

A tiny Chrome extension for **Discord in the browser** that lets you
hide the channel sidebar to maximize your chat view — with a toggle button in the
top-right corner and a hover-to-peek strip so you can still reach your channels.

## Features

- **Two toolbar buttons** in the top-right, just left of the Inbox button:
  - **Channels toggle** (columns icon): hide/show the channel list for the
    current server.
  - **Servers toggle** (dots icon, to its left): hide/show the far-left server
    rail.
- **Chat expands leftward**: when either is hidden, its column is fully removed so
  the chat grows to fill the space — no leftover gray gap.
- **Hover to peek** (channels only): when the channel list is hidden, move your
  mouse to the strip directly to the right of the server icons and the channels
  wipe out from the server list's edge as an overlay — no need to fully toggle
  them on. The reveal animates smoothly in both directions.
- **Remembers your choices** across reloads and tabs (stored per browser).

## Install (Load Unpacked)

1. Open Chrome and go to `chrome://extensions`.
2. Turn on **Developer mode** (toggle in the top-right).
3. Click **Load unpacked**.
4. Select the folder where you downloaded/cloned this repository (the folder that
   contains `manifest.json`).
5. Open (or reload) `https://discord.com/app`. You'll see two small icons in the
   top-right toolbar, just left of the Inbox button.

## Usage

- Click the **columns** icon to hide/show the channel list.
- Click the **dots** icon (to its left) to hide/show the server rail.
- While the channel list is hidden, hover the thin highlighted strip just right of
  the server icons to peek the channels. Move your mouse away and it slides back.

## Updating

After editing any file, return to `chrome://extensions` and click the **reload**
(circular arrow) icon on the "Dynamic Discord Sidebar" card, then refresh your
Discord tab.

## Notes

Discord ships obfuscated CSS class names that change over time. This extension
matches them loosely (`sidebarList_*`, `guilds_*`, `panels_*`, `toolbar_*`) and
derives the channel column from the DOM tree rather than trusting exact
selectors, so it should survive most Discord updates. If Discord ever changes
things enough to break it, the element-finding helpers at the top of `content.js`
(`getGuilds`, `getChannelList`, `getChat`, `getChannelColumn`) are where to look.

## Privacy

This extension collects no data, makes no network requests, and requires no
special permissions. It only runs a content script on `discord.com` to restyle
the layout. Your hide/show preferences are stored locally in your browser.
