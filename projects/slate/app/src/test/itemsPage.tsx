import { type ComponentProps, useState } from "react";
import { ItemsPage as ControlledItemsPage } from "../pages/ItemsPage";

interface ItemsPageProps extends Omit<
  ComponentProps<typeof ControlledItemsPage>,
  "openId" | "onOpen" | "onClose"
> {
  initialOpenId?: string;
}

export function ItemsPage({ initialOpenId, ...props }: ItemsPageProps) {
  const [openId, setOpenId] = useState(initialOpenId);

  return (
    <ControlledItemsPage
      {...props}
      openId={openId}
      onOpen={setOpenId}
      onClose={(id) =>
        setOpenId((current) => (current === id ? undefined : current))
      }
    />
  );
}
