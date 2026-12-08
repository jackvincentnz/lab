import { type ComponentProps, useState } from "react";
import { ItemsPage as ControlledItemsPage } from "../pages/ItemsPage";

interface ItemsPageProps extends Omit<
  ComponentProps<typeof ControlledItemsPage>,
  "openId" | "onOpen" | "onClose" | "onItemGone"
> {
  initialOpenId?: string;
}

export function ItemsPage({ initialOpenId, ...props }: ItemsPageProps) {
  const [openId, setOpenId] = useState(initialOpenId);

  function close(id: string) {
    setOpenId((current) => (current === id ? undefined : current));
  }

  return (
    <ControlledItemsPage
      {...props}
      openId={openId}
      onOpen={setOpenId}
      onClose={close}
      onItemGone={close}
    />
  );
}
