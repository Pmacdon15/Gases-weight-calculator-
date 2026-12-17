# Gases weight calculator

Truck load calculator for gas cylinders. Tap a colored gas circle on a cylinder row to add that cylinder, and see what's left of the truck's payload, the total loaded, and each gas by count and weight.

- **Trucks:** pick a truck, or add and edit your own with GVWR + tare or total capacity.
- **Saved on your device:** trucks, the current load, kg/lbs and any changed cylinder weights stay in this browser (localStorage).
- **Clear load** with undo.
- **Installable and offline:** add it to your home screen from the browser menu. After the first visit it opens and works with no signal (service worker in `public/sw.js`).

## Run it

```bash
npm install
npm run dev
```

## Android widget

`widget/` holds the source of the matching home screen widget for the Claude app. See [AGENTS.md](AGENTS.md): the website and widget share the same gases, cylinders and trucks, and changes go to both.
