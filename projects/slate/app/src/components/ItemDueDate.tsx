import { useState } from "react";
import { Box } from "@mantine/core";
import { DatePickerInput } from "@mantine/dates";
import { IconCalendarDue } from "@tabler/icons-react";
import { shortDayName } from "../dates";
import { claimEscapeWhileOpen } from "./claimEscapeWhileOpen";

interface ItemDueDateProps {
  dueDate: string | null;
  disabled: boolean;
  onChange(dueDate: string | null): void;
}

export function ItemDueDate({ dueDate, disabled, onChange }: ItemDueDateProps) {
  const [opened, setOpened] = useState(false);

  return (
    <Box onKeyDownCapture={claimEscapeWhileOpen(opened)}>
      <DatePickerInput
        size="xs"
        aria-label="Due date"
        placeholder="Add due date"
        leftSection={<IconCalendarDue size={14} />}
        valueFormatter={({ date }) =>
          typeof date === "string" ? shortDayName(date) : ""
        }
        highlightToday
        clearable
        clearButtonProps={{ "aria-label": "Remove due date", disabled }}
        getDayProps={() => ({ disabled })}
        value={dueDate}
        onChange={(picked) => {
          if (picked !== dueDate) {
            onChange(picked);
          }
        }}
        popoverProps={{
          onOpen: () => setOpened(true),
          onClose: () => setOpened(false),
        }}
      />
    </Box>
  );
}
