import { mount } from "./vpanel.js";
import { Schedule, pad, ordinal, weekdays } from "./schedule.js";

const get = (id) => document.getElementById(id);
const modes = document.querySelectorAll("[data-mode]");
const zones = document.querySelectorAll("[data-zone]");
const fields = Array.from(document.querySelectorAll(".parts input"));
const expression = get("expression");
const copy = get("copy");
const hint = get("hint");

class CronBuilder {
    mode = "weekly";
    utc = false;
    days = new Set([1, 2, 3, 4, 5]);
    localZone =
        Intl.DateTimeFormat().resolvedOptions().timeZone || "Local time";

    constructor() {
        for (const n of [1, 2, 3, 4, 5, 6, 0]) {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = weekdays[n];
            button.dataset.day = n;
            button.onclick = () => {
                if (this.days.has(n)) this.days.delete(n);
                else this.days.add(n);
                this.generate();
            };
            get("days").append(button);
        }
        get("all").onclick = () => {
            this.days =
                this.days.size === 7
                    ? new Set([1, 2, 3, 4, 5])
                    : new Set([0, 1, 2, 3, 4, 5, 6]);
            this.generate();
        };
        for (let i = 0; i < 60; i++) {
            get("minute").add(new Option(pad(i), i));
            if (i < 24) get("hour").add(new Option(pad(i), i));
            if (i > 0 && i < 32) get("day").add(new Option(ordinal(i), i));
        }
        for (const n of [1, 2, 3, 4, 5, 6, 10, 12, 15, 20, 30]) {
            get("interval").add(
                new Option(n === 1 ? "1 minute" : n + " minutes", n),
            );
        }
        for (const select of document.querySelectorAll("select")) {
            select.onchange = () => this.generate();
        }
        for (const button of modes) {
            button.onclick = () => {
                this.setMode(button.dataset.mode);
                if (this.mode !== "custom") this.generate();
                else if (!expression.value.trim())
                    this.setExpression("* * * * *");
            };
        }
        for (const button of zones) {
            button.onclick = () => {
                this.utc = button.dataset.zone === "utc";
                for (const zone of zones)
                    zone.setAttribute("aria-pressed", button === zone);
                this.preview();
            };
        }
        for (const field of fields) {
            field.maxLength = 48;
            field.autocomplete = "off";
            field.spellcheck = false;
            field.oninput = () => {
                field.value = field.value.replace(/\s/g, "");
                expression.value = fields.map((item) => item.value).join(" ");
                this.preview();
            };
        }
        expression.oninput = () => {
            this.setMode("custom");
            this.syncFields();
            this.preview();
        };
        get("reset").onclick = () => this.reset();
        copy.onclick = () => this.copy();
        this.reset();
        this.refreshAtMinute();
        document.addEventListener("visibilitychange", () => {
            if (!document.hidden) this.preview();
        });
    }

    reset() {
        get("hour").value = "9";
        get("minute").value = "0";
        get("interval").value = "15";
        get("day").value = "1";
        this.days = new Set([1, 2, 3, 4, 5]);
        this.setMode("weekly");
        this.generate();
    }

    setMode(mode) {
        this.mode = mode;
        for (const button of modes)
            button.setAttribute("aria-pressed", button.dataset.mode === mode);
        get("week").hidden = mode !== "weekly";
        get("month-row").hidden = mode !== "monthly";
        get("interval-row").hidden = mode !== "interval";
        get("fields").hidden = mode !== "custom";
        get("time-row").hidden = mode === "interval" || mode === "custom";
        get("hour").hidden = get("separator").hidden = mode === "hourly";
        get("time-label").textContent =
            mode === "hourly" ? "Minute past the hour" : "At time";
    }

    generate() {
        const hour = get("hour").value;
        const minute = get("minute").value;
        let day = "*";
        let days = "*";
        switch (this.mode) {
            case "interval": {
                const step = get("interval").value;
                return this.setExpression(
                    step === "1" ? "* * * * *" : "*/" + step + " * * * *",
                );
            }
            case "hourly":
                return this.setExpression(minute + " * * * *");
            case "weekly":
                for (const button of get("days").children) {
                    button.setAttribute(
                        "aria-pressed",
                        this.days.has(Number(button.dataset.day)),
                    );
                }
                get("all").textContent =
                    this.days.size === 7 ? "Weekdays" : "Every day";
                if (!this.days.size) return this.setExpression("");
                if (this.days.size < 7)
                    days = Array.from(this.days).sort().join(",");
                if (days === "1,2,3,4,5") days = "1-5";
                break;
            case "monthly":
                day = get("day").value;
                break;
        }
        this.setExpression([minute, hour, day, "*", days].join(" "));
    }

    setExpression(value) {
        expression.value = value;
        this.syncFields();
        this.preview();
    }

    syncFields() {
        const values = expression.value.trim().split(/\s+/);
        fields.forEach((field, i) => {
            field.value = values[i] || "";
        });
    }

    preview() {
        clearTimeout(this.feedback);
        copy.querySelector("span").textContent = "Copy";
        get("timezone").textContent = this.utc
            ? "UTC"
            : this.localZone.replaceAll("_", " ");
        const runs = get("runs");
        runs.replaceChildren();
        try {
            if (!this.days.size && this.mode === "weekly")
                throw new Error("Choose at least one weekday.");
            const schedule = new Schedule(expression.value);
            const dates = schedule.upcoming(this.utc);
            get("summary").textContent = schedule.describe();
            this.showRuns(dates);
            expression.setAttribute("aria-invalid", "false");
            copy.disabled = false;
            get("empty").hidden = true;
            hint.textContent =
                "Paste any five-field expression here to edit it.";
            if (schedule.eitherDay)
                hint.textContent =
                    "Runs when either the day of the month or the weekday matches.";
            else if (schedule.day.first > 28)
                hint.textContent = "Months without this day are skipped.";
        } catch (error) {
            expression.setAttribute("aria-invalid", "true");
            hint.textContent = error.message;
            copy.disabled = true;
            get("summary").textContent = "Check your schedule";
            get("empty").hidden = false;
        }
    }

    showRuns(dates) {
        const zone = this.utc ? { timeZone: "UTC" } : {};
        const dateFormat = new Intl.DateTimeFormat("en-US", {
            weekday: "short",
            month: "short",
            day: "numeric",
            ...zone,
        });
        const timeFormat = new Intl.DateTimeFormat("en-GB", {
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
            ...zone,
        });
        const now = new Date();
        const year = (date) =>
            this.utc ? date.getUTCFullYear() : date.getFullYear();
        for (const date of dates) {
            const row = document.createElement("li");
            const label = document.createElement("span");
            const time = document.createElement("time");
            label.textContent = dateFormat.format(date);
            if (year(date) !== year(now))
                label.textContent += ", " + year(date);
            time.dateTime = date.toISOString();
            time.textContent = timeFormat.format(date);
            row.append(label, time);
            get("runs").append(row);
        }
        const first = dates[0];
        const h = this.utc ? first.getUTCHours() : first.getHours();
        const m = this.utc ? first.getUTCMinutes() : first.getMinutes();
        get("hours").style.transform =
            "rotate(" + ((h % 12) * 30 + m / 2) + "deg)";
        get("minutes").style.transform = "rotate(" + m * 6 + "deg)";
    }

    refreshAtMinute() {
        setTimeout(
            () => {
                if (!document.hidden) this.preview();
                this.refreshAtMinute();
            },
            60020 - (Date.now() % 60000),
        );
    }

    async copy() {
        const value = expression.value.trim().replace(/\s+/g, " ");
        try {
            await navigator.clipboard.writeText(value);
        } catch {
            // Opaque frames may lack clipboard permission. Keep the text selected for manual copy.
            expression.focus();
            expression.select();
            let copied = false;
            try {
                copied = document.execCommand("copy");
            } catch {}
            if (!copied) {
                hint.textContent =
                    "Expression selected. Use your device’s Copy command.";
                return;
            }
        }
        copy.querySelector("span").textContent = "Copied";
        hint.textContent = "Expression copied to the clipboard.";
        clearTimeout(this.feedback);
        this.feedback = setTimeout(() => this.preview(), 2000);
    }
}

mount(({ appearance }) => {
    document.body.dataset.appearance = appearance;
    new CronBuilder();
});
