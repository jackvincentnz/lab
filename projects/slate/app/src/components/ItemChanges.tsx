import { Stack, Text, Title } from "@mantine/core";
import type { ItemChange } from "../api";
import { dayAndTime, longDayName } from "../dates";
import { statusStyles } from "../statuses";

interface ItemChangesProps {
  changes: ItemChange[];
}

const actorNames: Record<ItemChange["actor"], string> = {
  user: "You",
  agent: "An agent",
};

const list = new Intl.ListFormat("en", { type: "conjunction" });

function updated({ changes }: ItemChange): string {
  const parts: string[] = [];
  if (changes.name) {
    parts.push(
      `renamed it from “${changes.name.from}” to “${changes.name.to}”`,
    );
  }
  if (changes.description) {
    parts.push("changed the description");
  }
  if (changes.sources) {
    parts.push("changed the sources");
  }
  if (changes.dueDate) {
    parts.push(
      changes.dueDate.to
        ? `set the due date to ${longDayName(changes.dueDate.to)}`
        : "removed the due date",
    );
  }
  if (changes.status) {
    parts.push(
      `marked it ${statusStyles[changes.status.to].label.toLowerCase()}`,
    );
  }
  return list.format(parts);
}

function relatedItem({ relatedName }: ItemChange): string {
  return relatedName === null ? "an item" : `“${relatedName}”`;
}

function what(change: ItemChange): string {
  switch (change.kind) {
    case "added":
      return "added it";
    case "updated":
      return updated(change);
    case "moved":
      return "moved it";
    case "deleted":
      return "deleted it";
    case "restored":
      return "restored it";
    case "related":
      return `related to ${relatedItem(change)}`;
    case "unrelated":
      return `unrelated from ${relatedItem(change)}`;
  }
}

export function ItemChanges({ changes }: ItemChangesProps) {
  if (changes.length === 0) {
    return null;
  }

  return (
    <Stack gap="xs">
      <Title order={3} size="xs" c="dimmed" tt="uppercase">
        History
      </Title>
      {changes.map((change) => (
        <Text key={change.id} size="sm">
          {actorNames[change.actor]} {what(change)}{" "}
          <Text span size="sm" c="dimmed">
            · {dayAndTime(new Date(change.at), new Date())}
          </Text>
        </Text>
      ))}
    </Stack>
  );
}
