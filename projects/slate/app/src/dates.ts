const DAY_MS = 24 * 60 * 60 * 1000;

export function daysSince(time: Date, now: Date): number {
  return Math.floor((now.getTime() - time.getTime()) / DAY_MS);
}

export function dayName(time: Date, now: Date): string {
  const daysAgo = Math.round((startOfDay(now) - startOfDay(time)) / DAY_MS);
  if (daysAgo === 0) {
    return "Today";
  }
  if (daysAgo === 1) {
    return "Yesterday";
  }
  return time.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    ...(time.getFullYear() !== now.getFullYear() && { year: "numeric" }),
  });
}

export function dayAndTime(time: Date, now: Date): string {
  const day = dayName(time, now);
  const clock = time.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
  return day === "Today" ? clock : `${day} ${clock}`;
}

export function daysUntil(day: string, now: Date): number {
  return Math.round((localDay(day).getTime() - startOfDay(now)) / DAY_MS);
}

export function dueLabel(dueDate: string, now: Date): string {
  const days = daysUntil(dueDate, now);
  if (days < 0) {
    return `${countOfDays(-days)} overdue`;
  }
  if (days === 0) {
    return "Due today";
  }
  if (days < 7) {
    return `${countOfDays(days)} left`;
  }
  const due = localDay(dueDate);
  return due.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    ...(due.getFullYear() !== now.getFullYear() && { year: "numeric" }),
  });
}

export function longDayName(day: string): string {
  return localDay(day).toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export function shortDayName(day: string): string {
  return localDay(day).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function countOfDays(days: number): string {
  return days === 1 ? "1 day" : `${days} days`;
}

function localDay(day: string): Date {
  const [year, month, date] = day.split("-").map(Number);
  const local = new Date(year, month - 1, date);
  local.setFullYear(year);
  return local;
}

function startOfDay(time: Date): number {
  return new Date(
    time.getFullYear(),
    time.getMonth(),
    time.getDate(),
  ).getTime();
}
