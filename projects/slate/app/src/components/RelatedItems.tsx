import {
  ActionIcon,
  Anchor,
  type AnchorProps,
  Box,
  Group,
  Select,
  Stack,
  Title,
} from "@mantine/core";
import { type ComponentPropsWithRef, useState } from "react";
import { IconX } from "@tabler/icons-react";
import { createLink } from "@tanstack/react-router";
import type { Item } from "../api";
import { viewOf } from "../itemLink";
import { StatusBadge } from "./StatusBadge";
import { claimEscapeWhileOpen } from "./claimEscapeWhileOpen";

interface RelatedItemsProps {
  related: Item[];
  candidates: Item[];
  openableIds: string[];
  readOnly: boolean;
  disabled: boolean;
  onOpen(id: string): void;
  onRelate(relatedId: string): void;
  onUnrelate(relatedId: string): void;
}

export function RelatedItems({
  related,
  candidates,
  openableIds,
  readOnly,
  disabled,
  onOpen,
  onRelate,
  onUnrelate,
}: RelatedItemsProps) {
  const [search, setSearch] = useState("");
  const [opened, setOpened] = useState(false);

  if (readOnly && related.length === 0) {
    return null;
  }

  return (
    <Stack gap="xs">
      <Title order={3} size="xs" c="dimmed" tt="uppercase">
        Related items
      </Title>
      {related.map((relatedItem) => (
        <Group key={relatedItem.id} gap="xs" wrap="nowrap">
          <StatusBadge status={relatedItem.status} />
          {openableIds.includes(relatedItem.id) ? (
            <Anchor
              component="button"
              size="sm"
              ta="start"
              flex={1}
              onClick={() => onOpen(relatedItem.id)}
            >
              {relatedItem.name}
            </Anchor>
          ) : (
            <AnchorLink
              to="/items/$view"
              params={{ view: viewOf(relatedItem) }}
              search={{ item: relatedItem.id }}
              size="sm"
              flex={1}
            >
              {relatedItem.name}
            </AnchorLink>
          )}
          {!readOnly && (
            <ActionIcon
              variant="subtle"
              color="gray"
              size="sm"
              aria-label={`Remove ${relatedItem.name} from related items`}
              disabled={disabled}
              onClick={() => onUnrelate(relatedItem.id)}
            >
              <IconX size={14} />
            </ActionIcon>
          )}
        </Group>
      ))}
      {!readOnly && (
        <Box onKeyDownCapture={claimEscapeWhileOpen(opened)}>
          <Select
            aria-label="Add a related item"
            placeholder="Add a related item"
            size="xs"
            searchable
            selectFirstOptionOnChange
            searchValue={search}
            onSearchChange={setSearch}
            value={null}
            onDropdownOpen={() => setOpened(true)}
            onDropdownClose={() => setOpened(false)}
            disabled={disabled}
            data={candidates.map((candidate) => ({
              value: candidate.id,
              label: candidate.name,
            }))}
            onChange={(relatedId) => {
              if (relatedId !== null) {
                setSearch("");
                onRelate(relatedId);
              }
            }}
          />
        </Box>
      )}
    </Stack>
  );
}

interface AnchorTagProps
  extends AnchorProps, Omit<ComponentPropsWithRef<"a">, keyof AnchorProps> {}

function AnchorTag(props: AnchorTagProps) {
  return <Anchor component="a" {...props} />;
}

const AnchorLink = createLink(AnchorTag);
