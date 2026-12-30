# Campus interface

The school overview uses the supplied dashboard image as a layout and palette reference. Keep labels, charts, dates and navigation tied to school records. The default appearance is light. Account settings also support dark and system modes.

Use the indigo accent for selected navigation, the first summary card, primary actions and current data. A neutral bar shows the average across six grades. The enrollment chart links to grade-filtered sections. The distribution chart groups the same rows in pairs and includes text counts.

Use the shared layout for navigation and the account controls. The button sound provider in app.tsx covers normal buttons, links and dialogs through delegated events. Add data-silent to opt out. Store the preference locally. Sound assets and attribution live under public/sounds.

Shared portal styles live in resources/css/campus.css. Dashboard-only styles live in resources/css/overview.css.
