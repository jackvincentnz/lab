import {
  type ComponentPropsWithRef,
  createContext,
  type Dispatch,
  type MouseEvent,
  type SetStateAction,
  useCallback,
  useContext,
  useEffect,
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
  useLocation,
  useNavigate,
  useParams,
} from "@tanstack/react-router";
// Inlined, it would be a data: URL, which the service's content security policy blocks.
import mark from "../../icons/slate-mark.svg?no-inline";
import { LinkAddress } from "./components/LinkAddress";
import { linkedItemId, useLinkedItem } from "./itemLink";
import { ListUpdates } from "./ListUpdates";
import { ItemsPage } from "./pages/ItemsPage";
import { type ViewName, views } from "./views";

const SEARCH_DELAY_MS = 250;
const MAX_SEARCH_LENGTH = 200;

interface OpenItem {
  view: ViewName;
  id: string;
}

interface ViewPageState {
  search: string | undefined;
  open: OpenItem | undefined;
  setOpen: Dispatch<SetStateAction<OpenItem | undefined>>;
}

const ViewPageContext = createContext<ViewPageState | undefined>(undefined);

export function App() {
  const { view } = useParams({ strict: false });
  const navigate = useNavigate();
  const { searchStr } = useLocation();
  const [linkedId, setLinkedId] = useState(() => linkedItemId(searchStr));
  const [open, setOpen] = useState<OpenItem>();
  const [shownView, setShownView] = useState(view);
  if (view !== shownView) {
    setShownView(view);
    if (open?.view !== view) {
      setOpen(undefined);
    }
  }
  const linked = useLinkedItem(linkedId);
  useEffect(() => {
    if (linked === undefined) {
      return;
    }
    setLinkedId(undefined);
    if (linked.found) {
      setOpen({ view: linked.view, id: linked.id });
      void navigate({
        to: "/items/$view",
        params: { view: linked.view },
        replace: true,
      });
    }
  }, [linked, navigate]);
  const [narrowNavOpened, setNarrowNavOpened] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState<string>();
  const searchLater = useDebouncedCallback(showSearch, SEARCH_DELAY_MS);
  const searchRef = useRef<HTMLInputElement>(null);
  useHotkeys([["mod+K", () => searchRef.current?.focus()]], []);

  function changeSearch(text: string) {
    setSearchText(text);
    setLinkedId(undefined);
    if (text.trim() === "") {
      searchLater.cancel();
      showSearch(undefined);
    } else {
      searchLater(text.trim());
    }
  }

  function showSearch(next: string | undefined) {
    if ((next === undefined) !== (search === undefined)) {
      setOpen(undefined);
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
        {linkedId === undefined ? (
          <ViewPageContext value={{ search, open, setOpen }}>
            <ListUpdates>
              <Outlet />
            </ListUpdates>
          </ViewPageContext>
        ) : (
          <Center p="xl">
            <Loader aria-label="Opening the linked item" />
          </Center>
        )}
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
}

export function ViewPage({ view }: ViewPageProps) {
  const { search, open, setOpen } = useContext(ViewPageContext)!;
  const close = useCallback(
    (id: string) =>
      setOpen((current) => (current?.id === id ? undefined : current)),
    [setOpen],
  );

  return (
    <ItemsPage
      key={search === undefined ? view : "search"}
      view={view}
      search={search}
      openId={open?.view === view ? open.id : undefined}
      onOpen={(id) => setOpen({ view, id })}
      onClose={close}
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
