# Campus interface

The school overview uses the supplied dashboard image as a layout and palette reference. Keep labels, charts, dates and navigation tied to school records. The default appearance is dark. Existing appearance preferences remain available through the theme controls.

Use charcoal surfaces and an amber accent in dark mode for selected navigation icons, primary actions and current data. Keep summary cards consistent. A neutral bar shows the average across six grades. The enrollment chart links to grade-filtered sections. The distribution chart groups the same rows in pairs and includes text counts.

Use the shared layout for navigation and the account controls. The button sound provider in app.tsx covers normal buttons, links and dialogs through delegated events. Add data-silent to opt out. Store the preference locally. Sound assets and attribution live under public/sounds.

Shared portal styles live in resources/css/campus.css. Dashboard-only styles live in resources/css/overview.css. Shared layout and dark palette overrides live in resources/css/portal-theme.css.
