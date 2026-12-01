import {
  Button,
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerBody,
  DrawerFooter,
  Input,
  Select,
  SelectItem,
  addToast,
} from "@heroui/react";
import { BadgeCheck } from "lucide-react";
import { useState } from "react";

import { useCreateUser, useUpdateUser } from "../../../hooks/useData";
import { useRevealInputOnFocus } from "../../../hooks/useRevealInputOnFocus";
import {
  fieldInputClassNames,
  fieldSelectClassNames,
} from "../../../components/ui/fieldStyles";
import type { User } from "../../../types";
import {
  composePhoneForStorage,
  DEFAULT_PHONE_COUNTRY_ID,
  parseStoredPhone,
  PHONE_COUNTRY_OPTIONS,
  type PhoneCountryId,
} from "../../../utils/phone";

type UserModalProps = {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  mode: "create" | "edit";
};

export const UserModal = ({ isOpen, onClose, user, mode }: UserModalProps) => {
  const initialPhone = mode === "edit" && user ? parseStoredPhone(user.phoneNumber) : null;
  const [name, setName] = useState(mode === "edit" && user ? user.name : "");
  const [phoneLocal, setPhoneLocal] = useState(initialPhone?.localNumber || "");
  const [phoneCountry, setPhoneCountry] = useState<PhoneCountryId>(
    initialPhone?.countryId || DEFAULT_PHONE_COUNTRY_ID,
  );

  // Personal data is captured only on create; edit keeps the stored values untouched.
  const [email, setEmail] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [gender, setGender] = useState("");

  const revealInput = useRevealInputOnFocus();

  const createUser = useCreateUser();
  const updateUser = useUpdateUser();

  const isPhoneLocked = mode === "edit" && Boolean(user?.isVerified);

  const handleSave = async () => {
    try {
      const trimmedName = name.trim();
      if (!trimmedName) {
        addToast({ title: "Ingresá el nombre del cliente", color: "warning" });
        return;
      }

      const data: {
        name: string;
        phoneNumber?: string;
        email?: string;
        birthDate?: string | null;
        gender?: string;
      } = { name: trimmedName };

      if (mode === "create") {
        data.email = email.trim();
        data.birthDate = birthDate || null;
        data.gender = gender;
      }

      // Verified clients have a phone verified via WhatsApp OTP; never resend
      // it so the backend phone-lock guard is not triggered.
      if (!isPhoneLocked) {
        const phone = composePhoneForStorage(phoneCountry, phoneLocal);
        // El modelo exige teléfono: validamos acá para no fallar con un error crudo.
        if (!phoneLocal.trim() || !phone) {
          addToast({ title: "Ingresá el teléfono del cliente", color: "warning" });
          return;
        }
        data.phoneNumber = phone;
      }

      if (mode === "create") {
        await createUser.mutateAsync(data);
        addToast({ title: "Cliente creado correctamente", color: "success" });
      } else if (user) {
        await updateUser.mutateAsync({ id: user._id, data });
        addToast({ title: "Cliente guardado correctamente", color: "success" });
      }

      onClose();
    } catch (err) {
      const message =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        "Error al guardar cliente";
      addToast({ title: message, color: "danger" });
    }
  };

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      size="full"
      placement="right"
      backdrop="blur"
    >
      <DrawerContent className="bg-surface-container-high text-foreground dark">
        <DrawerHeader className="flex flex-col gap-1 border-b border-black/5 dark:border-white/5 pb-4">
          <h2 className="text-2xl font-black">
            {mode === "create" ? "Nuevo Cliente" : "Editar Cliente"}
          </h2>
          <p className="text-sm text-on-surface-variant font-normal">
            Completa la información del perfil del cliente.
          </p>
        </DrawerHeader>
        <DrawerBody className="py-8 space-y-8 dark">
          <div className="max-w-2xl mx-auto space-y-6">
            <div className="space-y-2">
              <span id="client-name-label" className="text-sm font-semibold text-on-surface-variant uppercase tracking-wider">Nombre Completo</span>
              <Input
                placeholder="Ej: Juan Perez"
                aria-labelledby="client-name-label"
                value={name}
                onValueChange={setName}
                onFocus={revealInput}
                variant="bordered"
                size="lg"
                classNames={fieldInputClassNames.lg}
                className="dark"
              />
            </div>

            <div className="space-y-2">
              <span id="client-phone-label" className="text-sm font-semibold text-on-surface-variant uppercase tracking-wider">Teléfono</span>
              <div className="flex gap-3">
                <Select
                  label="País"
                  selectedKeys={[phoneCountry]}
                  onSelectionChange={(keys) => {
                    const nextCountry = Array.from(keys)[0] as PhoneCountryId;
                    if (nextCountry) setPhoneCountry(nextCountry);
                  }}
                  variant="bordered"
                  size="lg"
                  className="w-48"
                  classNames={fieldSelectClassNames.lg}
                  isDisabled={isPhoneLocked}
                >
                  {PHONE_COUNTRY_OPTIONS.map((country) => (
                    <SelectItem key={country.id} textValue={`${country.label} (${country.dialCode})`}>
                      {country.label} ({country.dialCode})
                    </SelectItem>
                  ))}
                </Select>
                <Input
                  placeholder="Ej: 351..."
                  aria-labelledby="client-phone-label"
                  value={phoneLocal}
                  onValueChange={(value) => setPhoneLocal(value.replace(/\D/g, ""))}
                  onFocus={revealInput}
                  variant="bordered"
                  size="lg"
                  className="flex-grow"
                  classNames={fieldInputClassNames.lg}
                  isDisabled={isPhoneLocked}
                />
              </div>
              {isPhoneLocked && (
                <p className="flex items-center gap-1.5 text-xs font-medium text-success">
                  <BadgeCheck size={14} />
                  Teléfono verificado por WhatsApp — no editable
                </p>
              )}
            </div>

            {mode === "create" && (
              <>
                <div className="space-y-2">
                  <span id="client-email-label" className="text-sm font-semibold text-on-surface-variant uppercase tracking-wider">Email</span>
                  <Input
                    type="email"
                    placeholder="Ej: juan@mail.com"
                    aria-labelledby="client-email-label"
                    value={email}
                    onValueChange={setEmail}
                    onFocus={revealInput}
                    variant="bordered"
                    size="lg"
                    classNames={fieldInputClassNames.lg}
                    className="dark"
                  />
                </div>

                <div className="space-y-2">
                  <span id="client-birth-label" className="text-sm font-semibold text-on-surface-variant uppercase tracking-wider">Fecha de nacimiento</span>
                  <Input
                    type="date"
                    aria-labelledby="client-birth-label"
                    value={birthDate}
                    onValueChange={setBirthDate}
                    onFocus={revealInput}
                    variant="bordered"
                    size="lg"
                    classNames={fieldInputClassNames.lg}
                    className="dark"
                  />
                </div>

                <div className="space-y-2">
                  <span id="client-gender-label" className="text-sm font-semibold text-on-surface-variant uppercase tracking-wider">Género</span>
                  <Select
                    aria-labelledby="client-gender-label"
                    placeholder="Sin especificar"
                    selectedKeys={gender ? [gender] : []}
                    onSelectionChange={(keys) => setGender(Array.from(keys)[0] as string)}
                    variant="bordered"
                    size="lg"
                    classNames={fieldSelectClassNames.lg}
                  >
                    <SelectItem key="femenino">Femenino</SelectItem>
                    <SelectItem key="masculino">Masculino</SelectItem>
                    <SelectItem key="otro">Otro</SelectItem>
                  </Select>
                </div>
              </>
            )}
          </div>
        </DrawerBody>
        <DrawerFooter className="border-t border-black/5 dark:border-white/5 pt-4">
          <div className="flex gap-3 w-full max-w-2xl mx-auto">
            <Button
              variant="light"
              onPress={onClose}
              className="rounded-md font-bold flex-1"
              size="lg"
            >
              Cancelar
            </Button>
            <Button
              color="primary"
              onPress={handleSave}
              className="rounded-md font-black flex-1"
              size="lg"
              isLoading={createUser.isPending || updateUser.isPending}
            >
              {mode === "create" ? "Crear Cliente" : "Guardar Cambios"}
            </Button>
          </div>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
};
