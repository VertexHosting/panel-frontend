# Cron builder

This example adds a **Cron builder** link to the workspace sidebar. Everything runs in the extension iframe. It needs no API key or separate backend, stores no data and never schedules a job.

Pick a preset or paste a five-field expression such as `*/15 9-17 * * MON-FRI`. The fields are minute, hour, day of month, month and weekday. They support wildcards, lists, ranges, steps and three-letter month and weekday names. The preview interprets the same expression in your browser’s time zone or UTC. Match that choice to the scheduler you will use.

From the frontend repository, run either command.

```sh
npm run dev:extensions -- examples/extensions/cron-builder
npm run pack:extension -- examples/extensions/cron-builder
```

The first starts the local panel with this extension. The second builds `target/extensions/vertex.cron-1.0.0.vpx`. Upload it in **Admin → Extensions** and enable access for your account.

The manifest registers the page. In `dist/`, `vpanel.js` handles the panel bridge, `app.js` connects the controls to the preview and `schedule.js` parses expressions and finds upcoming runs.
