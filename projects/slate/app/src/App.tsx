import {
  type ComponentPropsWithRef,
  createContext,
  type Dispatch,
  type MouseEvent,
  type SetStateAction,
  useCallback,
  useContext,
  useRef,
  useState,
} from "react";
import {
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
import { IconSearch } from "@tabler/icons-react";
import {
  createLink,
  Outlet,
  useNavigate,
  useParams,
  useSearch,
} from "@tanstack/react-router";
// Inlined, it would be a data: URL, which the service's content security policy blocks.
import mark from "../../icons/slate-mark.svg?no-inline";
import { LinkAddress } from "./components/LinkAddress";
import { ListUpdates } from "./ListUpdates";
import { ItemsPage } from "./pages/ItemsPage";
import { type ViewName, views } from "./views";

const SEARCH_DELAY_MS = 250;
const MAX_SEARCH_LENGTH = 200;

interface ViewPageState {
  search: string | undefined;
  searchOpenId: string | undefined;
  setSearchOpenId: Dispatch<SetStateAction<string | undefined>>;
}

const ViewPageContext = createContext<ViewPageState | undefined>(undefined);

export function App() {
  const { view } = useParams({ strict: false });
  const { item } = useSearch({ strict: false });
  const navigate = useNavigate();
  const [narrowNavOpened, setNarrowNavOpened] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState<string>();
  const [searchOpenId, setSearchOpenId] = useState<string>();
  const searchLater = useDebouncedCallback(showSearch, SEARCH_DELAY_MS);
  const searchRef = useRef<HTMLInputElement>(null);
  useHotkeys([["mod+K", () => searchRef.current?.focus()]], []);
  const [shownItem, setShownItem] = useState(item);
  if (item !== shownItem) {
    setShownItem(item);
    // Only a followed link or Back and Forward open an item from the address during a search.
    if (item !== undefined && searchText !== "") {
      changeSearch("");
    }
  }

  function changeSearch(text: string) {
    setSearchText(text);
    if (text.trim() === "") {
      searchLater.cancel();
      showSearch(undefined);
    } else {
      searchLater(text.trim());
    }
  }

  function showSearch(next: string | undefined) {
    if (next !== undefined && search === undefined && item !== undefined) {
      void navigate({ to: ".", search: {}, replace: true });
    }
    if ((next === undefined) !== (search === undefined)) {
      setSearchOpenId(undefined);
    }
    setSearch(next);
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
            active={search === undefined && name === view}
            onClick={(event) => {
              if (opensElsewhere(event)) {
                return;
              }
              changeSearch("");
              setNarrowNavOpened(false);
            }}
          />
        ))}
      </AppShell.Navbar>
      <AppShell.Main bg="gray.0">
        <ViewPageContext value={{ search, searchOpenId, setSearchOpenId }}>
          <ListUpdates>
            <Outlet />
          </ListUpdates>
        </ViewPageContext>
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

interface ViewPageProps {
  view: ViewName;
  openId: string | undefined;
  onOpen(id: string): void;
  onClose(id: string): void;
  onItemGone(id: string): void;
}

// An item opened from search results stays out of the address until the search has an address of its own.
export function ViewPage({
  view,
  openId,
  onOpen,
  onClose,
  onItemGone,
}: ViewPageProps) {
  const { search, searchOpenId, setSearchOpenId } =
    useContext(ViewPageContext)!;
  const closeSearchItem = useCallback(
    (id: string) =>
      setSearchOpenId((current) => (current === id ? undefined : current)),
    [setSearchOpenId],
  );

  if (search === undefined) {
    return (
      <ItemsPage
        key={view}
        view={view}
        openId={openId}
        onOpen={onOpen}
        onClose={onClose}
        onItemGone={onItemGone}
      />
    );
  }

  return (
    <ItemsPage
      key="search"
      view={view}
      search={search}
      openId={searchOpenId}
      onOpen={setSearchOpenId}
      onClose={closeSearchItem}
      onItemGone={closeSearchItem}
    />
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

// The router marks the link of the view in the address as the current page, even under a search.
function ViewNavLinkAnchor({ active, ...props }: ViewNavLinkAnchorProps) {
  return (
    <NavLink
      component="a"
      active={active}
      {...props}
      aria-current={active ? "page" : undefined}
    />
  );
}

const ViewNavLink = createLink(ViewNavLinkAnchor);
