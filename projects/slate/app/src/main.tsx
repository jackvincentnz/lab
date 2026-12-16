import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MantineProvider } from "@mantine/core";
import { createBrowserHistory, RouterProvider } from "@tanstack/react-router";
import "@fontsource-variable/inter/index.css";
import "@mantine/core/styles.css";
import "@mantine/dates/styles.css";
import "@mantine/notifications/styles.css";
import { createSlateClient, createQueryClient } from "./api";
import { createSlateRouter } from "./router";
import { SlateProvider } from "./SlateProvider";
import { theme } from "./theme";

const client = createSlateClient("/api");
const queryClient = createQueryClient();
const router = createSlateRouter({
  history: createBrowserHistory(),
  client,
  queryClient,
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MantineProvider theme={theme}>
      <SlateProvider client={client} queryClient={queryClient}>
        <RouterProvider router={router} />
      </SlateProvider>
    </MantineProvider>
  </StrictMode>,
);
