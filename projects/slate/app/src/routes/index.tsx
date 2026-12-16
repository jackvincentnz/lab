import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({
      to: "/items/$view",
      params: { view: "today" },
      replace: true,
    });
  },
});
