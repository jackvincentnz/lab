import { Badge } from "@mantine/core";
import { IconCalendarDue } from "@tabler/icons-react";
import { daysUntil, dueLabel, longDayName } from "../dates";

interface DueBadgeProps {
  dueDate: string;
  now: Date;
}

export function DueBadge({ dueDate, now }: DueBadgeProps) {
  const days = daysUntil(dueDate, now);
  const color = days < 0 ? "red" : days === 0 ? "orange" : "gray";

  return (
    <Badge
      variant="light"
      color={color}
      radius="sm"
      leftSection={<IconCalendarDue size={12} />}
      title={`Due ${longDayName(dueDate)}`}
    >
      {dueLabel(dueDate, now)}
    </Badge>
  );
}
