import {
  type ComponentPropsWithRef,
  type MouseEvent,
  useRef,
  useState,
} from "react";
import {
  ActionIcon,
  AppShell,
  Box,
  Burger,
  Center,
  CloseButton,
  Group,
  Image,
  Kbd,
  Loader,
  NavLink,
  type NavLinkProps,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { useDebouncedCallback, useHotkeys } from "@mantine/hooks";
import { Notifications } from "@mantine/notifications";
import { IconArrowLeft, IconArrowRight, IconSearch } from "@tabler/icons-react";
import {
  createLink,
  Outlet,
  useLocation,
  useNavigate,
  useParams,
  useRouter,
  useSearch,
} from "@tanstack/react-router";
// Inlined, it would be a data: URL, which the service's content security policy blocks.
import mark from "../../icons/slate-mark.svg?no-inline";
import { LinkAddress } from "./components/LinkAddress";
import { useHistoryAvailability } from "./historyEntries";
import { ListUpdates } from "./ListUpdates";
import { MAX_SEARCH_LENGTH, type ViewName, views } from "./views";

const SEARCH_DELAY_MS = 250;

export function App() {
  const { view } = useParams({ strict: false });
  const { q } = useSearch({ strict: false });
  const { state } = useLocation();
  const navigate = useNavigate();
  const [narrowNavOpened, setNarrowNavOpened] = useState(false);
  const [searchText, setSearchText] = useState(q ?? "");
  const searchLater = useDebouncedCallback(showSearch, SEARCH_DELAY_MS);
  const address = [view, q].join("\n");
  const [shownAddress, setShownAddress] = useState(address);
  if (address !== shownAddress) {
    setShownAddress(address);
    // Typing runs ahead of the address, which holds only the trimmed text once the wait ends.
    if ((q ?? "") !== searchText.trim()) {
      searchLater.cancel();
      setSearchText(q ?? "");
    }
  }
  const searchRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const { canGoBack, canGoForward } = useHistoryAvailability();
  useHotkeys(
    [
      ["mod+K", () => searchRef.current?.focus()],
      ["mod+[", goBack],
      ["mod+]", goForward],
    ],
    [],
  );

  function goBack() {
    if (canGoBack) {
      router.history.back();
    }
  }

  function goForward() {
    if (canGoForward) {
      router.history.forward();
    }
  }

  function changeSearch(text: string) {
    setSearchText(text);
    if (text.trim() === "") {
      searchLater.cancel();
      leaveSearch();
    } else {
      searchLater(text.trim());
    }
  }

  function showSearch(next: string) {
    if (q === undefined) {
      void navigate({
        to: "/items/search",
        search: { q: next },
        state: { startView: view ?? "today" },
      });
    } else {
      void navigate({
        to: "/items/search",
        search: (previous) => ({ ...previous, q: next }),
        state: (previous) => previous,
        replace: true,
      });
    }
  }

  function leaveSearch() {
    if (q !== undefined) {
      void navigate({
        to: "/items/$view",
        params: { view: state.startView ?? "today" },
      });
    }
  }

  return (
    <AppShell
      header={{ height: 56 }}
      navbar={{
        width: 200,
        breakpoint: "sm",
        collapsed: { mobile: !narrowNavOpened },
      }}
    >
      <AppShell.Header>
        <Group h="100%" px="lg" gap="xs" wrap="nowrap">
          <Group flex={1} gap="xs" wrap="nowrap">
            <Burger
              opened={narrowNavOpened}
              onClick={() => setNarrowNavOpened((opened) => !opened)}
              hiddenFrom="sm"
              size="sm"
              aria-label={narrowNavOpened ? "Hide views" : "Show views"}
            />
            <ActionIcon
              variant="subtle"
              color="gray"
              aria-label="Back"
              disabled={!canGoBack}
              onClick={goBack}
            >
              <IconArrowLeft size={18} />
            </ActionIcon>
            <ActionIcon
              variant="subtle"
              color="gray"
              aria-label="Forward"
              disabled={!canGoForward}
              onClick={goForward}
            >
              <IconArrowRight size={18} />
            </ActionIcon>
            <Image src={mark} alt="" w={28} h={28} />
            <Title order={1} fz="lg" fw={700}>
              Slate
            </Title>
          </Group>
          <TextInput
            ref={searchRef}
            type="search"
            w={{ base: 200, sm: 400 }}
            aria-label="Search every item"
            placeholder="Search every item"
            maxLength={MAX_SEARCH_LENGTH}
            leftSection={<IconSearch size={16} />}
            rightSectionWidth={searchText === "" ? 42 : undefined}
            rightSection={
              searchText === "" ? (
                <Kbd size="xs">⌘K</Kbd>
              ) : (
                <CloseButton
                  size="sm"
                  aria-label="Clear search"
                  onClick={() => {
                    changeSearch("");
                    searchRef.current?.focus();
                  }}
                />
              )
            }
            value={searchText}
            onChange={(event) => changeSearch(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                changeSearch("");
              }
            }}
          />
          <Box flex={1} />
        </Group>
      </AppShell.Header>
      <AppShell.Navbar p="xs" aria-label="Views">
        {(Object.keys(views) as ViewName[]).map((name) => (
          <ViewNavLink
            key={name}
            to="/items/$view"
            params={{ view: name }}
            search={name === view ? true : {}}
            label={views[name].label}
            active={name === view}
            onClick={(event) => {
              if (opensElsewhere(event)) {
                return;
              }
              searchLater.cancel();
              setSearchText("");
              setNarrowNavOpened(false);
            }}
          />
        ))}
      </AppShell.Navbar>
      <AppShell.Main bg="gray.0">
        <ListUpdates>
          <Outlet />
        </ListUpdates>
      </AppShell.Main>
      {/* Narrow enough to stay clear of the side-by-side item panel at its widest, 60% of the window. */}
      <Notifications
        position="bottom-left"
        layout="stacked"
        containerWidth={360}
      />
      <LinkAddress />
    </AppShell>
  );
}

function opensElsewhere(event: MouseEvent) {
  return (
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  );
}

export function ItemPending() {
  return (
    <Center p="xl">
      <Loader aria-label="Opening the linked item" />
    </Center>
  );
}

export function PageNotFound() {
  return (
    <Center p="xl">
      <Text c="dimmed">This page does not exist. Choose a view.</Text>
    </Center>
  );
}

interface ViewNavLinkAnchorProps
  extends NavLinkProps, Omit<ComponentPropsWithRef<"a">, keyof NavLinkProps> {}

function ViewNavLinkAnchor(props: ViewNavLinkAnchorProps) {
  return <NavLink component="a" {...props} />;
}

const ViewNavLink = createLink(ViewNavLinkAnchor);
