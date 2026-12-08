import { useState } from "react";
import { Alert, Button, Group, NumberInput, Stack } from "@mantine/core";
import type { Settings } from "../api";

const MIN_IN_PROGRESS_LIMIT = 1;
const MAX_IN_PROGRESS_LIMIT = 20;

interface SettingsFormProps {
  settings: Settings;
  saving: boolean;
  failed: boolean;
  onSave(settings: Settings): void;
  onCancel(): void;
}

export function SettingsForm({
  settings,
  saving,
  failed,
  onSave,
  onCancel,
}: SettingsFormProps) {
  const [inProgressLimit, setInProgressLimit] = useState<number | string>(
    settings.inProgressLimit,
  );

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (typeof inProgressLimit === "number") {
          onSave({ inProgressLimit });
        }
      }}
    >
      <Stack>
        <NumberInput
          label="Work in progress limit"
          description="Slate warns you when more items than this are in progress."
          min={MIN_IN_PROGRESS_LIMIT}
          max={MAX_IN_PROGRESS_LIMIT}
          clampBehavior="strict"
          allowDecimal={false}
          allowNegative={false}
          value={inProgressLimit}
          onChange={setInProgressLimit}
          selectAllOnFocus
          data-autofocus
        />
        {failed && <Alert color="red" title="Could not save your settings" />}
        <Group justify="flex-end" gap="xs">
          <Button variant="default" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            type="submit"
            loading={saving}
            disabled={typeof inProgressLimit !== "number"}
          >
            Save
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
