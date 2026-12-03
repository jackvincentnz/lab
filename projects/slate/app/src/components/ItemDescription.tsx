import { useRef, type FormEvent } from "react";
import {
  Button,
  Group,
  Stack,
  Text,
  Textarea,
  Title,
  Typography,
} from "@mantine/core";
import Markdown, { defaultUrlTransform } from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Item } from "../api";
import {
  descriptionLinkError,
  opensInSlate,
} from "../../../links/src/links.js";
import { useItemDraft, type SaveDraft } from "./useItemDraft";

interface ItemDescriptionProps {
  item: Item;
  readOnly: boolean;
  disabled: boolean;
  saving: boolean;
  onDescribe: SaveDraft;
  onDescribeCancel(): void;
}

export function ItemDescription({
  item,
  readOnly,
  disabled,
  saving,
  onDescribe,
  onDescribeCancel,
}: ItemDescriptionProps) {
  const { draft, start, change, submit, cancel } = useItemDraft(
    item,
    descriptionOf,
    onDescribe,
  );
  const returnFocus = useRef(false);

  const linkError =
    draft === undefined ? undefined : descriptionLinkError(draft.value);

  function submitDescription(event: FormEvent) {
    event.preventDefault();
    if (linkError === undefined) {
      submit();
    }
  }

  function cancelDescription() {
    if (!saving) {
      onDescribeCancel();
      cancel();
    }
  }

  function startDescription() {
    returnFocus.current = true;
    start();
  }

  // Closing the editor removes the control that had focus, which leaves focus on the page.
  function focusAfterEdit(button: HTMLButtonElement | null) {
    if (button !== null && returnFocus.current) {
      returnFocus.current = false;
      if (document.activeElement === document.body) {
        button.focus();
      }
    }
  }

  if (readOnly) {
    return (
      item.description !== "" && (
        <Stack gap="xs">
          <Title order={3} size="xs" c="dimmed" tt="uppercase">
            Description
          </Title>
          <Description markdown={item.description} />
        </Stack>
      )
    );
  }

  if (draft === undefined) {
    return (
      <Stack gap="xs">
        <Group justify="space-between">
          <Title order={3} size="xs" c="dimmed" tt="uppercase">
            Description
          </Title>
          {item.description !== "" && (
            <Button
              ref={focusAfterEdit}
              variant="subtle"
              size="compact-xs"
              aria-label="Edit description"
              onClick={startDescription}
            >
              Edit
            </Button>
          )}
        </Group>
        {item.description === "" ? (
          <Button
            ref={focusAfterEdit}
            variant="default"
            size="xs"
            style={{ alignSelf: "flex-start" }}
            onClick={startDescription}
          >
            Add a description
          </Button>
        ) : (
          <Description markdown={item.description} />
        )}
      </Stack>
    );
  }

  return (
    <form
      onSubmit={submitDescription}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          cancelDescription();
        }
      }}
    >
      <Stack gap="xs">
        <Title order={3} size="xs" c="dimmed" tt="uppercase">
          Description
        </Title>
        {draft.refusedFrom !== undefined && (
          <Text size="xs" c="dimmed" component="div">
            {item.updatedAt === draft.refusedFrom.updatedAt ? (
              "Changed elsewhere."
            ) : item.description === "" ? (
              "Changed elsewhere. The description is now empty."
            ) : (
              <>
                Changed elsewhere. Current description:
                <Description markdown={item.description} />
              </>
            )}
          </Text>
        )}
        <Textarea
          label="Markdown"
          value={draft.value}
          error={linkError}
          onChange={(event) => change(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && event.metaKey) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
          ref={focusAtEnd}
          autosize
          minRows={6}
          styles={{
            input: { fontFamily: "var(--mantine-font-family-monospace)" },
          }}
        />
        <Group gap="xs">
          <Button
            type="submit"
            size="xs"
            disabled={linkError !== undefined}
            data-disabled={disabled || undefined}
            aria-disabled={disabled}
          >
            Save
          </Button>
          <Button
            variant="default"
            size="xs"
            data-disabled={disabled || undefined}
            aria-disabled={disabled}
            onClick={cancelDescription}
          >
            Cancel
          </Button>
        </Group>
      </Stack>
    </form>
  );
}

function descriptionOf(item: Item) {
  return item.description;
}

function focusAtEnd(textarea: HTMLTextAreaElement | null) {
  if (textarea !== null) {
    textarea.focus();
    textarea.setSelectionRange(textarea.value.length, textarea.value.length);
  }
}

interface DescriptionProps {
  markdown: string;
}

function Description({ markdown }: DescriptionProps) {
  return (
    <Typography fz="sm" style={{ overflowWrap: "anywhere" }}>
      <Markdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        urlTransform={(url) =>
          opensInSlate(url) ? url : defaultUrlTransform(url)
        }
        components={{
          a: ({ href, children }) =>
            href !== undefined && opensInSlate(href) ? (
              <a href={href} target="_blank" rel="noreferrer">
                {children}
              </a>
            ) : (
              children
            ),
        }}
      >
        {markdown}
      </Markdown>
    </Typography>
  );
}
