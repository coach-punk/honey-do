# Honey-Do — Printable Checklist Studio

> A clean, minimal monochrome checklist studio crafted specifically for physical printing. Type your tasks digitally, print razor-sharp sheets for the fridge or workshop, and write in new items on the fly with designated handwriting lines.

![Honey-Do Preview](https://img.shields.io/badge/Design-Minimal_Monochrome-000000?style=for-the-badge)
![Print Ready](https://img.shields.io/badge/Print-Letter_%26_A4-success?style=for-the-badge)
![React 19](https://img.shields.io/badge/React-19.3-61dafb?style=for-the-badge)
![TypeScript](https://img.shields.io/badge/TypeScript-6.0-blue?style=for-the-badge)
![Vite](https://img.shields.io/badge/Vite-8.3-646cff?style=for-the-badge)
![License](https://img.shields.io/badge/License-MIT-black?style=for-the-badge)

---

## Features

- **WYSIWYG Paper Canvas**: The editing interface looks and behaves like a physical sheet of paper. Click any task, section header, or metadata field to edit in place.
- **Zero Ink Waste / Laser-Friendly Print Styling**: Crisp monochrome lines (`#000000` on `#ffffff`), clean checkbox outlines, and fine hairlines for black-and-white laser or inkjet printers.
- **Handwriting Ruled Lines**: Every section features customizable blank lines (`[-] [count] [+]`) with an empty checkbox so you can write in additional tasks with a pen.
- **Multiple Print Layouts**:
  - **Full Page (Letter & A4)**: Full-sheet checklist with 1-column or 2-column density.
  - **Half-Sheet (2-Up)**: Two `5.5" × 8.5"` mini notepads side-by-side in landscape with a dashed cutting line. Toggle split sections or twin copies.
- **Blank Template Mode**: Switch from filled tasks to an empty, pre-titled ruled checklist for pen-and-paper use.
- **Multi-List Management**: Save and switch between multiple checklists. Everything auto-saves to browser `localStorage`.
- **Todo.txt, Markdown, and JSON**: Two-way Todo.txt and Markdown import/export, plus full workspace JSON backup and restore.
- **TodoMVC Controls**: Filter by `All`, `Active`, or `Completed`, with live counters, Toggle All, and Clear Completed.
- **Bullet Journal (BuJo) Rapid Logging**: Switch between checkboxes and BuJo bullets, with a printable BuJo Key in the footer.
- **Keyboard Workflow**:
  - Press Enter to create and jump to the next task.
  - Press Backspace on an empty task to delete it and move focus to the previous task.
  - Focus a checkbox and press Space or Enter to toggle it.
  - Press ⌘P or Ctrl+P to open the system print dialog.

---

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v20 or higher)
- [pnpm](https://pnpm.io/)

This project uses [Vite+](https://viteplus.dev/guide/). After install, `pnpm` scripts call the local `vp` CLI.

### Installation

```bash
git clone https://github.com/coach-punk/honey-do.git
cd honey-do
pnpm install
```

### Development Server

```bash
pnpm run dev
```

Open [http://localhost:5173/](http://localhost:5173/) or the port shown in your terminal.

### Building for Production

```bash
pnpm run build
pnpm run preview
```

### Checks

```bash
pnpm exec vp check
pnpm exec vp test
```

---

## Recommended Print Settings

| Setting                 | Recommended Value                                            |
| :---------------------- | :----------------------------------------------------------- |
| **Destination**         | Save as PDF or your physical printer                         |
| **Paper Size**          | **US Letter** (8.5 × 11 in) or **A4** (matching the toolbar) |
| **Orientation**         | **Portrait** (Full Page) or **Landscape** (Half-Sheet 2-Up)  |
| **Margins**             | **Default** or **Minimum**                                   |
| **Headers & Footers**   | **Disabled** (Honey-Do renders its own date and footer)      |
| **Background Graphics** | Optional (styles use CSS borders and lines)                  |

Honey-Do sets `@page` size and orientation from the current paper and layout controls.

---

## Deploy

Pushes to `main` run CI and can publish the static build to GitHub Pages. In the repository settings, set Pages source to **GitHub Actions**. The project site is then served from `/honey-do/`.

---

## Project Structure

```
honey-do/
├── index.html
├── package.json
├── vite.config.ts
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── types.ts
│   ├── defaultLists.ts
│   ├── index.css
│   ├── components/
│   │   ├── PaperSheet.tsx
│   │   ├── SectionBlock.tsx
│   │   ├── Toolbar.tsx
│   │   ├── Sidebar.tsx
│   │   ├── TodoMvcControls.tsx
│   │   ├── BujoBullet.tsx
│   │   └── ExportImportModal.tsx
│   └── utils/
│       ├── parseLists.ts
│       ├── todotxt.ts
│       ├── markdown.ts
│       ├── ids.ts
│       └── taskStatus.ts
└── LICENSE
```

---

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE).
