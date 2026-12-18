import { Button, Drawer, DrawerBody, DrawerContent, DrawerHeader, useDisclosure } from "@heroui/react";
import type { ReactNode } from "react";

type FormDrawerProps = {
  triggerLabel: string;
  title: string;
  children: ReactNode;
};

// Puts a group of inputs behind a button: the form opens in a drawer and sends from there.
export const FormDrawer = ({ triggerLabel, title, children }: FormDrawerProps) => {
  const { isOpen, onOpen, onOpenChange } = useDisclosure();
  return (
    <>
      <Button variant="flat" size="sm" onPress={onOpen}>{triggerLabel}</Button>
      <Drawer isOpen={isOpen} onOpenChange={onOpenChange} placement="right" size="lg" backdrop="blur">
        <DrawerContent>
          {() => (
            <>
              <DrawerHeader className="text-lg font-black">{title}</DrawerHeader>
              <DrawerBody className="space-y-3 pb-6">{children}</DrawerBody>
            </>
          )}
        </DrawerContent>
      </Drawer>
    </>
  );
};
