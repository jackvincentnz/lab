import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Center,
  Flex,
  Loader,
  Stack,
  Text,
} from "@mantine/core";
import {
  skipToken,
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  isChangedElsewhere,
  type Item,
  type ItemStatus,
  type UpdateItemInput,
  useTRPC,
} from "../api";
import { AddItemForm } from "../components/AddItemForm";
import { itemLink } from "../itemLink";
import { ItemList } from "../components/ItemList";
import { ItemPanel } from "../components/ItemPanel";
import { ListHeading } from "../components/ListHeading";
import { PanelResizeHandle } from "../components/PanelResizeHandle";
import { ViewList } from "../components/ViewList";
import {
  type DeletedItem,
  useDeletedItemNotice,
} from "../components/useDeletedItemNotice";
import type { SaveCallbacks } from "../components/useItemDraft";
import { useResizablePanel } from "../components/useResizablePanel";
import { searchView, type ViewName, views } from "../views";

type ItemEdit = Pick<
  UpdateItemInput,
  "name" | "description" | "addSources" | "removeSources" | "replaceSource"
>;

const SLOW_SAVE_MS = 300;

interface ItemsPageProps {
  view: ViewName;
  search?: string;
  openId: string | undefined;
  onOpen: (id: string) => void;
  onClose: (id: string) => void;
}

export function ItemsPage({
  view,
  search,
  openId,
  onOpen,
  onClose,
}: ItemsPageProps) {
  const searching = search !== undefined;
  const { label, query, empty } = searching ? searchView(search) : views[view];
  const today = !searching && view === "today";
  const done = !searching && view === "done";
  const showsDeleted = !searching && view === "deleted";
  const headed = !today && !done;
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  // Keeps the last results while the next search loads, instead of a loader on each word.
  const items = useQuery({
    ...trpc.listItems.queryOptions(query),
    placeholderData: (previous) => (previous?.length ? previous : undefined),
  });
  const settings = useQuery(trpc.getSettings.queryOptions());
  const addItem = useMutation(trpc.addItem.mutationOptions());
  const updateItem = useMutation(trpc.updateItem.mutationOptions());
  const moveItem = useMutation(trpc.moveItem.mutationOptions());
  const deleteItem = useMutation(trpc.deleteItem.mutationOptions());
  const restoreItem = useMutation(trpc.restoreItem.mutationOptions());
  const relateItems = useMutation(trpc.relateItems.mutationOptions());
  const unrelateItems = useMutation(trpc.unrelateItems.mutationOptions());
  const changes = [
    addItem,
    updateItem,
    moveItem,
    deleteItem,
    restoreItem,
    relateItems,
    unrelateItems,
  ];
  const saving = useIsMutating() > 0;
  const [addFailed, setAddFailed] = useState(false);
  const disabled = useSlowSave(saving);
  const panel = useResizablePanel();
  const changedElsewhere = isChangedElsewhere(updateItem.error);
  const [deleted, setDeleted] = useState<DeletedItem>();
  const opened = items.data?.find((item) => item.id === openId);
  const openedChanges = useQuery(
    trpc.listItemChanges.queryOptions(
      opened === undefined ? skipToken : { id: opened.id },
    ),
  );
  const openedRelated = useQuery(
    trpc.listRelatedItems.queryOptions(
      opened === undefined ? skipToken : { id: opened.id },
    ),
  );
  const unlistedOpenId =
    items.data !== undefined && opened === undefined ? openId : undefined;
  useEffect(() => {
    if (unlistedOpenId !== undefined) {
      onClose(unlistedOpenId);
    }
  }, [unlistedOpenId, onClose]);
  useDeletedItemNotice(deleted, {
    disabled,
    restoring: restoreItem.isPending,
    onUndo: (item) => {
      if (hasPendingChange()) {
        return;
      }
      clearSaveError();
      restoreItem.mutate(
        { id: item.id },
        { onSuccess: () => setDeleted(undefined) },
      );
    },
    onDismiss: () => setDeleted(undefined),
  });

  function hasPendingChange() {
    return queryClient.isMutating() > 0;
  }

  function clearSaveError() {
    setAddFailed(false);
    for (const change of changes) {
      if (!change.isPending) {
        change.reset();
      }
    }
  }

  // Each change carries the updatedAt of the list that reloads after the previous change, so changes go one at a time. An add carries none, so adds need not wait.
  function startChange() {
    if (hasPendingChange()) {
      return false;
    }
    beginChange();
    return true;
  }

  function beginChange() {
    clearSaveError();
    setDeleted(undefined);
  }

  function changeStatus(
    item: Item,
    status: ItemStatus,
    onSettled?: () => void,
  ) {
    if (!startChange()) {
      return false;
    }
    updateItem.mutate(
      { id: item.id, status, updatedAt: item.updatedAt },
      { onSettled },
    );
    return true;
  }

  function changeDueDate(item: Item, dueDate: string | null) {
    if (!startChange()) {
      return;
    }
    updateItem.mutate({ id: item.id, dueDate, updatedAt: item.updatedAt });
  }

  function saveEdit(
    editedFrom: Item,
    change: ItemEdit,
    { onSaved, onChanged }: SaveCallbacks,
  ) {
    if (!startChange()) {
      return;
    }
    updateItem.mutate(
      { id: editedFrom.id, ...change, updatedAt: editedFrom.updatedAt },
      {
        onSuccess: onSaved,
        onError: (error) => {
          if (isChangedElsewhere(error)) {
            onChanged();
          }
        },
      },
    );
  }

  return (
    <Flex
      ref={panel.containerRef}
      direction={{ base: "column-reverse", md: "row" }}
      align="flex-start"
    >
      <Stack flex={1} miw={0} w="100%" p={{ base: "md", md: "xl" }}>
        {today && (
          <AddItemForm
            onAdd={(name, onFailed) => {
              beginChange();
              addItem.mutateAsync({ name }).catch(() => {
                setAddFailed(true);
                onFailed();
              });
            }}
          />
        )}
        {items.isError && (
          <Alert color="red" title="Could not load your list">
            <Button
              variant="light"
              color="red"
              size="xs"
              loading={items.isFetching}
              onClick={() => void items.refetch()}
            >
              Retry
            </Button>
          </Alert>
        )}
        {changedElsewhere ? (
          <Alert color="yellow" title="Not saved: the item changed elsewhere">
            Check the item before you try again.
          </Alert>
        ) : (
          (addFailed || changes.some((change) => change.isError)) && (
            <Alert color="red" title="Could not save your change" />
          )
        )}
        {(headed || items.isPending || items.data !== undefined) && (
          <Stack gap="xs">
            {headed && (
              <ListHeading>
                {label}
                {searching &&
                  items.data !== undefined &&
                  ` · ${items.data.length}`}
              </ListHeading>
            )}
            {items.isPending && (
              <Center>
                <Loader aria-label="Loading your list" />
              </Center>
            )}
            {items.data?.length === 0 && <Text c="dimmed">{empty}</Text>}
            {items.data !== undefined && items.data.length > 0 && !today && (
              <ViewList
                label={label}
                items={items.data}
                groupByDayDone={done}
                showStatus={searching}
                disabled={disabled}
                openId={opened?.id}
                onOpen={(item) => {
                  clearSaveError();
                  onOpen(item.id);
                }}
                onStatusChange={changeStatus}
                {...(view === "deleted" && {
                  onRestore: (item: Item) => {
                    if (!startChange()) {
                      return;
                    }
                    restoreItem.mutate({ id: item.id });
                  },
                })}
              />
            )}
            {items.data !== undefined && items.data.length > 0 && today && (
              <ItemList
                items={items.data}
                disabled={disabled}
                openId={opened?.id}
                inProgressLimit={settings.data?.inProgressLimit}
                onMove={(move, onSettled) => {
                  if (!startChange()) {
                    return false;
                  }
                  moveItem.mutate(move, { onSettled });
                  return true;
                }}
                onOpen={(item) => {
                  clearSaveError();
                  onOpen(item.id);
                }}
                onStatusChange={changeStatus}
              />
            )}
          </Stack>
        )}
      </Stack>
      {opened !== undefined && (
        <PanelResizeHandle handleProps={panel.handleProps} />
      )}
      {opened !== undefined && (
        <ItemPanel
          item={opened}
          link={itemLink(opened)}
          changes={openedChanges.data}
          related={openedRelated.data}
          relatedCandidates={items.data?.filter(
            (candidate) =>
              candidate.id !== opened.id &&
              !openedRelated.data?.some(
                (relatedItem) => relatedItem.id === candidate.id,
              ),
          )}
          openableIds={items.data?.map((listed) => listed.id)}
          onOpenRelated={(id) => {
            clearSaveError();
            onOpen(id);
          }}
          onRelate={(relatedId) => {
            if (startChange()) {
              relateItems.mutate({ id: opened.id, relatedId });
            }
          }}
          onUnrelate={(relatedId) => {
            if (startChange()) {
              unrelateItems.mutate({ id: opened.id, relatedId });
            }
          }}
          width={panel.width}
          readOnly={showsDeleted}
          disabled={disabled}
          saving={saving}
          onClose={() => {
            clearSaveError();
            onClose(opened.id);
          }}
          onRename={(editedFrom, name, callbacks) =>
            saveEdit(editedFrom, { name }, callbacks)
          }
          onRenameCancel={clearSaveError}
          onDescribe={(editedFrom, description, callbacks) =>
            saveEdit(editedFrom, { description }, callbacks)
          }
          onDescribeCancel={clearSaveError}
          onSourcesChange={(editedFrom, change, callbacks) =>
            saveEdit(editedFrom, change, callbacks)
          }
          onSourcesChangeCancel={clearSaveError}
          onStatusChange={(status) => changeStatus(opened, status)}
          onDueDateChange={(dueDate) => changeDueDate(opened, dueDate)}
          onDelete={(withKeyboard) => {
            if (!startChange()) {
              return;
            }
            deleteItem.mutate(
              { id: opened.id },
              {
                onSuccess: (item) => {
                  onClose(item.id);
                  setDeleted({ item, withKeyboard });
                },
              },
            );
          }}
        />
      )}
    </Flex>
  );
}

function useSlowSave(saving: boolean) {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (!saving) {
      return;
    }
    const timer = setTimeout(() => setSlow(true), SLOW_SAVE_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [saving]);

  return slow;
}
