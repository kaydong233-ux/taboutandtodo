# Tab Out × Todo List

**Keep tabs on your tabs — and your day.**

Tab Out × Todo List is a Chrome extension that turns your new tab page into a personal command center. Built on top of [Tab Out](https://github.com/zarazhangrui/tab-out) by Zara Zhang, this fork adds a daily **To-Do List** and a **Quick Links bar** directly into the new tab experience — so every time you open a tab, you see what you've got open *and* what you need to get done.

Built for people who open too many tabs, forget what they were doing, and need a gentle reminder of what actually matters today.

---

## What's new in this fork

### ✅ Daily To-Do List
A Morandi-palette task board at the top of your new tab page.

- **Tag-style cards** — each task gets its own color-coded card with a two-line text area
- **One click to complete** — check the box and the task fades out with a strikethrough animation
- **Completed tasks go to archive** — they don't just disappear. Click the folder button to review what you've finished
- **7-day history** — completed tasks are stored for a week, then automatically cleared. Clean and lightweight.
- **Timestamps** — every card shows the day, date, and time it was created (local time)
- **Morandi colors** — 8 soft, coordinated colors cycle across your tasks so nothing clashes

### 🔗 Quick Links bar
Up to 8 personal shortcuts, living right beside the greeting in the header — just like Chrome's default new tab, but yours.

- **Auto-fetches page title and favicon** — just paste a URL and the name fills itself in
- **Right-click to delete** — a small ✕ appears on right-click. Clean, no clutter.
- **Double-click to rename** — inline editing, no popups
- **Drag to reorder** — rearrange your shortcuts however you like
- **Drag a URL in** — drag any link from your address bar or bookmarks bar straight onto the shortcuts row

---

## All original Tab Out features are intact

- See all open tabs grouped by domain at a glance
- Close entire groups with a satisfying swoosh + confetti
- Duplicate tab detection with one-click cleanup
- Click any tab to jump to it (no new tab opened)
- Save tabs for later before closing them
- Archive of previously saved tabs with search

---

## Install

**No server. No API key. No config files.**  
This fork runs entirely as a Chrome extension with zero dependencies.

1. Download the ZIP from the [Releases](../../releases) page and unzip it
2. Go to `chrome://extensions` in Chrome
3. Enable **Developer mode** (top-right toggle)
4. Click **Load unpacked** and select the unzipped folder
5. Open a new tab — you're in

> If you have the original Tab Out installed, remove it first. Two new-tab extensions can't run at the same time.

---

## How to use

**Adding a task**
Click the **+** button in the Today's Tasks section (or press `Ctrl+T` / `Cmd+T`). Type your task and hit Enter.

**Completing a task**
Click the checkbox on the left of any task card. It strikes through and slides into the archive automatically.

**Reviewing completed tasks**
Click the **Completed** button on the right of the section header to see everything you've finished in the last 7 days, grouped by day.

**Adding a quick link**
Click the **+** icon in the header shortcuts row. Paste a URL — the name is optional and auto-filled. Hit Enter to save.

**Renaming a quick link**
Double-click the label under any shortcut icon to edit it inline.

**Deleting a quick link**
Right-click the shortcut icon to reveal the ✕ button, then click it.

---

## Design

The To-Do section uses a Morandi color palette — muted, coordinated, and easy on the eyes during long work sessions. No bright colors, no visual noise.

Cards are clean and line-free. Each one holds two lines of text comfortably, with a small timestamp in the bottom right corner showing when you wrote it.

---

## Credits

Built on top of [Tab Out](https://github.com/zarazhangrui/tab-out) by [Zara Zhang](https://x.com/zarazhangrui).  
To-Do List and Quick Links extensions by Kay.

---

## License

MIT — same as the original Tab Out.
