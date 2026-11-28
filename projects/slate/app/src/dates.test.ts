import { describe, expect, it } from "@lab/test-utils";
import {
  dayAndTime,
  dayName,
  daysSince,
  daysUntil,
  dueLabel,
  longDayName,
  shortDayName,
} from "./dates";

describe("daysSince", () => {
  it("counts whole days", () => {
    const days = daysSince(
      new Date("2026-11-22T09:00:00.000Z"),
      new Date("2026-11-27T10:00:00.000Z"),
    );

    expect(days).toBe(5);
  });

  it("counts a part day as none", () => {
    const days = daysSince(
      new Date("2026-11-22T09:00:00.000Z"),
      new Date("2026-11-23T08:59:59.999Z"),
    );

    expect(days).toBe(0);
  });
});

describe("dayName", () => {
  const now = new Date(2026, 10, 27, 15);

  it("names a time earlier today", () => {
    expect(dayName(new Date(2026, 10, 27, 0, 1), now)).toBe("Today");
  });

  it("names a time late yesterday", () => {
    expect(dayName(new Date(2026, 10, 26, 23, 59), now)).toBe("Yesterday");
  });

  it("names an earlier day by its date", () => {
    expect(dayName(new Date(2026, 10, 23, 11), now)).toBe(
      "Monday, November 23",
    );
  });

  it("names a day in an earlier year with its year", () => {
    expect(dayName(new Date(2025, 11, 30, 9), now)).toBe(
      "Tuesday, December 30, 2025",
    );
  });
});

describe("dayAndTime", () => {
  const now = new Date(2026, 10, 27, 15);

  it("gives only the time for a time today", () => {
    const time = new Date(2026, 10, 27, 10, 42);

    expect(dayAndTime(time, now)).toBe("10:42 AM");
  });

  it("names the day of a time before today", () => {
    const time = new Date(2026, 10, 26, 9, 5);

    expect(dayAndTime(time, now)).toBe("Yesterday 9:05 AM");
  });
});

describe("daysUntil", () => {
  const now = new Date(2026, 10, 27, 15);

  it("counts today as none", () => {
    expect(daysUntil("2026-11-27", now)).toBe(0);
  });

  it("counts calendar days ahead", () => {
    expect(daysUntil("2026-11-28", now)).toBe(1);
  });

  it("counts calendar days behind as negative", () => {
    expect(daysUntil("2026-11-25", now)).toBe(-2);
  });
});

describe("dueLabel", () => {
  const now = new Date(2026, 10, 27, 15);

  it.each([
    ["2026-11-26", "1 day overdue"],
    ["2026-11-20", "7 days overdue"],
    ["2026-11-27", "Due today"],
    ["2026-11-28", "1 day left"],
    ["2026-12-03", "6 days left"],
  ])("labels %s with the days to go", (dueDate, label) => {
    expect(dueLabel(dueDate, now)).toBe(label);
  });

  it("labels a day a week or more away with its date", () => {
    expect(dueLabel("2026-12-04", now)).toBe("Dec 4");
  });

  it("labels a day in a later year with its year", () => {
    expect(dueLabel("2027-01-08", now)).toBe("Jan 8, 2027");
  });
});

describe("longDayName", () => {
  it("names the day in full", () => {
    expect(longDayName("2026-12-04")).toBe("Friday, December 4, 2026");
  });

  it("keeps a year below 100", () => {
    expect(longDayName("0099-12-04")).toMatch(/December 4, 99$/);
  });
});

describe("shortDayName", () => {
  it("names the day briefly", () => {
    expect(shortDayName("2026-12-04")).toBe("Fri, Dec 4, 2026");
  });
});
