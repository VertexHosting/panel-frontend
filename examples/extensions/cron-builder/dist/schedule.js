const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
export const weekdays = "Sun Mon Tue Wed Thu Fri Sat".split(" ");
export const pad = (n) => String(n).padStart(2, "0");

export function ordinal(value) {
    if (value >= 11 && value <= 13) return value + "th";
    return value + (["th", "st", "nd", "rd"][value % 10] || "th");
}

class Field {
    constructor(raw, label, min, max, names) {
        this.raw = raw;
        this.values = new Set();
        this.star = raw.startsWith("*");
        const invalid = () =>
            new Error(
                label +
                    " must use " +
                    min +
                    "–" +
                    max +
                    (names ? " or three-letter names." : "."),
            );

        function number(text) {
            if (names) {
                const index = names.findIndex(
                    (name) => name.toUpperCase() === text.toUpperCase(),
                );
                if (index >= 0) return index + min;
            }
            if (!/^\d+$/.test(text)) throw invalid();
            const value = Number(text);
            if (value < min || value > max) throw invalid();
            return value;
        }

        for (const piece of raw.split(",")) {
            const [range, step = "1", ...extra] = piece.split("/");
            if (
                extra.length ||
                !/^\d+$/.test(step) ||
                Number(step) < 1 ||
                Number(step) > max - min + 1
            ) {
                throw new Error(
                    label +
                        " needs a step between 1 and " +
                        (max - min + 1) +
                        ".",
                );
            }
            let start = min;
            let end = max;
            if (range !== "*") {
                const bounds = range.split("-");
                if (bounds.length > 2) throw invalid();
                if (bounds.length === 1 && piece.includes("/")) {
                    throw new Error(
                        "Use */" +
                            step +
                            " or a range before the step in " +
                            label.toLowerCase() +
                            ".",
                    );
                }
                start = number(bounds[0]);
                end = number(bounds[1] ?? bounds[0]);
                if (start > end)
                    throw new Error(
                        label + " ranges must go from low to high.",
                    );
            }
            for (let n = start; n <= end; n += Number(step)) {
                this.values.add(names === weekdays && n === 7 ? 0 : n);
            }
        }
        this.list = Array.from(this.values).sort((a, b) => a - b);
    }

    get first() {
        return this.list[0];
    }
    get size() {
        return this.values.size;
    }
    get last() {
        return this.list[this.size - 1];
    }

    // Only call it "every N" when the interval stays even across the boundary.
    interval(period) {
        const step = period / this.size;
        if (!Number.isInteger(step)) return null;
        return this.list.every((n, i) => n === i * step) ? step : null;
    }
}

export class Schedule {
    constructor(expression) {
        const parts = expression.trim().split(/\s+/);
        if (parts.length !== 5)
            throw new Error(
                "Enter five fields in order — minute, hour, day, month, weekday.",
            );
        this.minute = new Field(parts[0], "Minute", 0, 59);
        this.hour = new Field(parts[1], "Hour", 0, 23);
        this.day = new Field(parts[2], "Day", 1, 31);
        this.month = new Field(parts[3], "Month", 1, 12, months);
        this.weekday = new Field(parts[4], "Weekday", 0, 7, weekdays);
    }

    get eitherDay() {
        // In Unix cron, two restricted day fields are alternatives.
        return !this.day.star && !this.weekday.star;
    }

    matchesDate(month, day, weekday) {
        if (!this.month.values.has(month)) return false;
        const byDate = this.day.values.has(day);
        const byWeek = this.weekday.values.has(weekday);
        return this.eitherDay ? byDate || byWeek : byDate && byWeek;
    }

    upcoming(utc, now = new Date()) {
        const runs = [];
        const date = new Date(now);
        // Skip entire dates for sparse schedules, including leap days.
        // On eligible dates, walk real minutes through DST gaps and folds.
        date.setTime(Math.floor(now.getTime() / 60000) * 60000 + 60000);
        const end = now.getTime() + 40 * 366 * 86400000;
        while (date.getTime() < end && runs.length < 5) {
            const month = (utc ? date.getUTCMonth() : date.getMonth()) + 1;
            const day = utc ? date.getUTCDate() : date.getDate();
            const weekday = utc ? date.getUTCDay() : date.getDay();
            if (!this.matchesDate(month, day, weekday)) {
                if (utc) date.setUTCHours(24, 0, 0, 0);
                else date.setHours(24, 0, 0, 0);
                continue;
            }
            const hour = utc ? date.getUTCHours() : date.getHours();
            const minute = utc ? date.getUTCMinutes() : date.getMinutes();
            if (this.hour.values.has(hour) && this.minute.values.has(minute)) {
                runs.push(new Date(date));
            }
            date.setTime(date.getTime() + 60000);
        }
        if (!runs.length)
            throw new Error("That date never occurs. Check the day and month.");
        return runs;
    }

    describeTime() {
        const { minute, hour } = this;
        if (hour.size === 1 && minute.size === 1)
            return "At " + pad(hour.first) + ":" + pad(minute.first);
        const hourly = hour.interval(24);
        const step = minute.interval(60);
        if (hourly && minute.size === 1) {
            const period =
                hourly === 1 ? "Every hour" : "Every " + hourly + " hours";
            if (minute.first === 0) return period;
            return period + " at minute " + pad(minute.first);
        }
        let minutes = "At minute" + (minute.size > 1 ? "s " : " ") + minute.raw;
        if (step === 1) minutes = "Every minute";
        else if (step === 60) minutes = "Every hour";
        else if (step) minutes = "Every " + step + " minutes";

        if (hour.size === 24)
            return step ? minutes : minutes + " of every hour";
        if (
            hour.last - hour.first + 1 === hour.size &&
            (step || minute.size === 1)
        ) {
            if (minute.size === 1) minutes = "Every hour";
            const start = pad(hour.first) + ":" + pad(minute.first);
            const end = pad(hour.last) + ":" + pad(minute.last);
            return minutes + " from " + start + " to " + end;
        }
        if (hourly)
            return (
                minutes +
                " during every " +
                ordinal(hourly) +
                " hour starting at midnight"
            );
        if (step === 60) minutes = "On the hour";
        if (hour.size === 1)
            return minutes + " during the " + pad(hour.first) + ":00 hour";
        return minutes + " during hours " + hour.raw;
    }

    describe() {
        const { day, month, weekday } = this;
        let when = this.describeTime();
        const days = weekday.list.join(",");
        let weekly = "";
        if (days === "1,2,3,4,5") weekly = "weekdays";
        else if (days === "0,6") weekly = "weekends";
        else if (weekday.size === 1) {
            weekly = [
                "Sundays",
                "Mondays",
                "Tuesdays",
                "Wednesdays",
                "Thursdays",
                "Fridays",
                "Saturdays",
            ][weekday.first];
        } else if (weekday.size !== 7)
            weekly = weekday.list.map((n) => weekdays[n]).join(", ");

        let monthly = "";
        if (day.size === 1) monthly = "the " + ordinal(day.first);
        else if (day.size !== 31) monthly = "days " + day.raw;
        if (this.eitherDay && (!monthly || !weekly)) {
            monthly = "";
            weekly = "";
        }

        let dates = monthly || weekly;
        if (monthly && weekly)
            dates =
                monthly + (this.eitherDay ? " or " : " falling on ") + weekly;
        if (month.size !== 12) {
            when += dates ? " on " + dates : "";
            when += " in " + month.list.map((n) => months[n - 1]).join(", ");
        } else if (this.hour.size === 1 && this.minute.size === 1 && !monthly) {
            const label = {
                weekdays: "Every weekday",
                weekends: "Every weekend",
                "": "Every day",
            }[weekly];
            return (label || weekly) + " at " + when.slice(3);
        } else if (dates) {
            when += " on " + dates;
            if (monthly && !weekly) when += " of each month";
        }
        return when;
    }
}
