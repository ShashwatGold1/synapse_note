# Synapse Note

**The Unified Workspace for Researchers, Teachers, and Students.**

Synapse Note combines the power of a structured notebook with an infinite creative canvas. It is designed to help you brainstorm, document, and collaborate in real-time.

## Features (MVP)

- **Hybrid Interface**: A split-screen view offering a distraction-free Text Editor (Left) and an Infinite Canvas (Right).
- **Infinite Canvas**: Powered by `tldraw`, allowing freehand drawing, diagrams, and sticky notes.
- **Structured Notes**: Powered by `TipTap`, allowing rich text documentation of your research or class notes.
- **Premium Design**: A "Deep Space" dark mode and high-contrast light mode.
- **Local Sync**: Your canvas state is saved to your browser automatically.

## Getting Started

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Run the development server**:
   ```bash
   npm run dev
   ```

3. **Open the App**:
   Visit [http://localhost:3000](http://localhost:3000).

## How to Use

- **Start Session**: Click the button on the landing page to enter a new Room.
- **Toggle Notebook**: Use the "Panel" icon on the top-left of the canvas to show/hide the text editor.
- **Drawing**: Use the toolbar on the bottom of the canvas to switch between Pen, Eraser, Shapes, and Arrows.

## Roadmap

- **Real-Time Device Sync**: Currently, the app works per-device. We will add a WebSocket server to enable live drawing between Teacher/Student devices.
- **User Roles**: "Teacher Mode" (Broadcast) vs "Student Mode" (Read-Only/Private Layer).
- **Export**: PDF export for finalized research papers.


## Data Repository of Download_Backtest_Deploy

This repository is designed to manage the Algo Data:  

## Git Workflow

Use the following steps to manage Data versioning:

```bash
ls
cd ..
cd your-project-folder
git status
git add .
git commit -m "Architecture is finalized"
git push origin master
