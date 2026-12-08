import { useState } from "react";
import { ActionIcon, Alert, Center, Loader, Modal } from "@mantine/core";
import { IconSettings } from "@tabler/icons-react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useTRPC } from "./api";
import { SettingsForm } from "./components/SettingsForm";

export function SettingsButton() {
  const [opened, setOpened] = useState(false);

  return (
    <>
      <ActionIcon
        variant="subtle"
        color="gray"
        aria-label="Settings"
        onClick={() => setOpened(true)}
      >
        <IconSettings size={18} />
      </ActionIcon>
      <Modal opened={opened} onClose={() => setOpened(false)} title="Settings">
        <SettingsDialogBody onClose={() => setOpened(false)} />
      </Modal>
    </>
  );
}

function SettingsDialogBody({ onClose }: { onClose(): void }) {
  const trpc = useTRPC();
  const settings = useQuery(trpc.getSettings.queryOptions());
  const updateSettings = useMutation(trpc.updateSettings.mutationOptions());

  if (settings.isError) {
    return <Alert color="red" title="Could not load your settings" />;
  }
  if (settings.data === undefined) {
    return (
      <Center>
        <Loader aria-label="Loading your settings" />
      </Center>
    );
  }
  return (
    <SettingsForm
      settings={settings.data}
      saving={updateSettings.isPending}
      failed={updateSettings.isError}
      onSave={(changed) =>
        updateSettings.mutate(changed, { onSuccess: onClose })
      }
      onCancel={onClose}
    />
  );
}
