"use client";

import {
  updateOverviewInstitutionAction,
  updatePnpgInstitutionAction,
} from "@/lib/actions/institution.action";
import { Institution, Product } from "@/lib/services/institution.service";
import { useInstitutionStore } from "@/lib/store/institution.store";
import { PRODUCT_MAP } from "@/lib/types/product";
import { cn } from "@/lib/utils";
import { apiOriginValues } from "@/features/onboarding/utils/constants";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { useLocalStorage } from "@uidotdev/usehooks";
import {
  ClipboardList,
  ClipboardType,
  Fingerprint,
  Landmark,
  LoaderCircleIcon,
  Locate,
  Mail,
  MapPin,
  PencilIcon,
  SaveIcon,
  Settings,
  XIcon,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Dispatch,
  FormEvent,
  KeyboardEvent,
  SetStateAction,
  useActionState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { toast } from "sonner";
import ConfirmChanges from "./confirm-changes";
import InfoItem, { editableFieldValue } from "./info-item";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  getInstitutionFieldErrors,
  institutionEditableFieldsSchema,
  InstitutionEditableField,
  InstitutionEditableFields,
} from "@/lib/validations/institution.schema";

type Props = {
  institutions: Array<Institution>;
  canEditInstitution: boolean;
  isPNPG?: boolean;
};

function resolveInstitution(
  institutions: Array<Institution>,
  institutionId: string | null,
) {
  if (institutionId) {
    const match = institutions.find((item) => item.id === institutionId);
    if (match) return match;
  }

  return institutions.at(0) ?? null;
}

function resolveProduct(
  institution: Institution | null,
  productId: string | null,
) {
  if (!institution) return null;

  if (productId) {
    const match = institution.onboarding.find(
      (item) => item.productId === productId,
    );
    if (match) return match;
  }

  return institution.onboarding.at(0) ?? null;
}

const editableFields: Array<{
  field: InstitutionEditableField;
  label: string;
}> = [
  { field: "description", label: "Ente" },
  { field: "zipCode", label: "ZIP" },
  { field: "digitalAddress", label: "PEC" },
  { field: "address", label: "Indirizzo" },
  { field: "origin", label: "Origin" },
  { field: "originId", label: "Origin ID" },
];

type FieldErrors = Partial<Record<InstitutionEditableField, string>>;

function getOriginalValues(
  institution: Institution | null,
  product: Product | null,
): InstitutionEditableFields {
  return {
    description: editableFieldValue(institution?.description),
    zipCode: editableFieldValue(institution?.zipCode),
    digitalAddress: editableFieldValue(institution?.digitalAddress),
    address: editableFieldValue(institution?.address),
    origin: editableFieldValue(product?.origin),
    originId: editableFieldValue(product?.originId),
  };
}

function getChanges(
  original: InstitutionEditableFields,
  values: InstitutionEditableFields,
) {
  return editableFields.flatMap(({ field, label }) => {
    const oldValue = original[field];
    const newValue = editableFieldValue(values[field]);

    if (oldValue === newValue) return [];

    return [{ field, label, oldValue, newValue }];
  });
}

export default function InstitutionInfo({
  institutions,
  canEditInstitution,
  isPNPG = false,
}: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [history, saveHistory] = useLocalStorage<{
    items: Array<{ id: string; name: string; taxCode: string }>;
  }>(`${isPNPG ? "institution-history-pnpg" : "institution-history"}`, {
    items: [],
  });

  const valuesFromStore = useInstitutionStore((state) => state.values);
  const resetStoreValues = useInstitutionStore((state) => state.resetValues);

  const institutionFromQuery = searchParams.get("institution");
  const productFromQuery = searchParams.get("product");
  const [currentInstitution, setCurrentInstitution] = useState(() =>
    resolveInstitution(institutions, institutionFromQuery),
  );
  const [currentProduct, setCurrentProduct] = useState(() =>
    resolveProduct(
      resolveInstitution(institutions, institutionFromQuery),
      productFromQuery,
    ),
  );
  const [confirmChangesDialogOpen, setConfigChangesDialogOpen] =
    useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const [state, action] = useActionState(
    isPNPG ? updatePnpgInstitutionAction : updateOverviewInstitutionAction,
    {},
  );
  const [isPending, startTransition] = useTransition();

  const originalValues = useMemo(
    () => getOriginalValues(currentInstitution, currentProduct),
    [currentInstitution, currentProduct],
  );
  const changes = useMemo(
    () => getChanges(originalValues, valuesFromStore),
    [originalValues, valuesFromStore],
  );

  function startEditing() {
    resetStoreValues(originalValues);
    setFieldErrors({});
    setIsEditing(true);
  }

  function cancelEditing() {
    if (isPending) return;

    resetStoreValues(originalValues);
    setFieldErrors({});
    setConfigChangesDialogOpen(false);
    setIsEditing(false);
  }

  function handleSave() {
    if (!canEditInstitution || !isEditing || isPending) return;

    const validation =
      institutionEditableFieldsSchema.safeParse(valuesFromStore);

    if (!validation.success) {
      setFieldErrors(getInstitutionFieldErrors(validation.error));
      toast.error("Alcuni campi non sono validi. Correggili e riprova.");
      return;
    }

    setFieldErrors({});
    // Salva i valori normalizzati (trim) così diff e invio coincidono.
    resetStoreValues(validation.data);

    if (getChanges(originalValues, validation.data).length === 0) {
      toast.info("Nessuna modifica da salvare.");
      setIsEditing(false);
      return;
    }

    setConfigChangesDialogOpen(true);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    handleSave();
  }

  function onKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    // Esc annulla l'editing solo dagli input: le select e il modale gestiscono
    // già Esc per chiudere il proprio popup.
    if (
      event.key === "Escape" &&
      isEditing &&
      !confirmChangesDialogOpen &&
      event.target instanceof HTMLInputElement
    ) {
      event.preventDefault();
      cancelEditing();
    }
  }

  const createQueryString = useCallback(
    (items: Array<{ key: string; value: string }>) => {
      const params = new URLSearchParams(searchParams.toString());
      items.forEach((item) => {
        params.set(item.key, item.value);
      });

      return params.toString();
    },
    [searchParams],
  );

  useEffect(() => {
    if (currentInstitution) {
      saveHistory({
        items: [
          {
            id: currentInstitution.id,
            name:
              currentInstitution.description ?? currentInstitution.origin ?? "",
            taxCode: currentInstitution.taxCode,
          },
          ...history.items
            .slice(0, 4)
            .filter((item) => item.id !== currentInstitution.id),
        ],
      });
    }
  }, []);

  // Dopo il salvataggio la action invalida la pagina e arrivano nuovi dati:
  // riallinea ente e prodotto selezionati alle istanze aggiornate.
  const currentSelectionRef = useRef({
    institutionId: currentInstitution?.id ?? null,
    product: currentProduct,
  });
  currentSelectionRef.current = {
    institutionId: currentInstitution?.id ?? null,
    product: currentProduct,
  };

  useEffect(() => {
    const { institutionId, product } = currentSelectionRef.current;
    const institution = resolveInstitution(institutions, institutionId);
    const sameOnboarding = institution?.onboarding.find(
      (item) =>
        item.productId === product?.productId &&
        item.tokenId === product?.tokenId,
    );

    setCurrentInstitution(institution);
    setCurrentProduct(
      sameOnboarding ?? resolveProduct(institution, product?.productId ?? null),
    );
  }, [institutions]);

  useEffect(() => {
    if (!currentInstitution?.id || !currentProduct?.productId) {
      return;
    }

    // Same-URL push refreshes the dynamic page in Next.js and retriggers this
    // effect, so skip the navigation when the query already matches.
    if (
      searchParams.get("institution") === currentInstitution.id &&
      searchParams.get("product") === currentProduct.productId
    ) {
      return;
    }

    const query = createQueryString([
      { key: "institution", value: currentInstitution.id },
      { key: "product", value: currentProduct.productId },
    ]);

    router.push(`${pathname}?${query}`);
  }, [
    pathname,
    router,
    createQueryString,
    currentInstitution,
    currentProduct,
    searchParams,
  ]);

  useEffect(() => {
    if (state.success) {
      toast.success("Dati dell'ente aggiornati con successo.");
      setConfigChangesDialogOpen(false);
      setFieldErrors({});
      setIsEditing(false);
      return;
    }

    if (!state.errors) return;

    const { root, ...serverFieldErrors } = state.errors;
    const knownFieldErrors = Object.fromEntries(
      Object.entries(serverFieldErrors).filter(([field]) =>
        editableFields.some((item) => item.field === field),
      ),
    ) as FieldErrors;

    if (Object.keys(knownFieldErrors).length > 0) {
      setFieldErrors(knownFieldErrors);
      setConfigChangesDialogOpen(false);
    }

    toast.error(root ?? "Controlla i dati inseriti e riprova.");
  }, [state]);

  if (!institutions || institutions.length < 1) {
    return <div>Not found</div>;
  }

  const editableItemProps = (field: InstitutionEditableField) => ({
    isEditable: canEditInstitution,
    isEditing,
    error: fieldErrors[field],
  });

  return (
    <section className="w-full flex flex-col gap-4">
      <div className="flex flex-row items-center gap-4">
        <InstitutionSelect
          institutions={institutions}
          currentInstitution={currentInstitution}
          setCurrentInstitution={setCurrentInstitution}
          onUpdateProduct={(product) => setCurrentProduct(product)}
          disabled={isEditing}
        />

        <ProductSelect
          products={currentInstitution?.onboarding}
          currentProduct={currentProduct}
          setCurrentProduct={setCurrentProduct}
          disabled={isEditing}
        />
        {currentProduct?.status === "DELETED" && (
          <Badge
            variant="destructive"
            className="col-span-5 px-2 py-1 text-white font-medium"
          >
            DELETED
          </Badge>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <InfoItem
          name="selectedInstitutionId"
          label="ID ente"
          value={currentInstitution?.id || "-"}
          valueClassName="font-mono text-sm break-all"
          isCopyable={Boolean(currentInstitution?.id)}
          className="rounded-xl border border-neutral-100 bg-neutral-50 px-4 py-3"
        />
        <InfoItem
          name="selectedProductTokenId"
          label="ID prodotto"
          value={currentProduct?.tokenId || "-"}
          valueClassName="font-mono text-sm break-all"
          isCopyable={Boolean(currentProduct?.tokenId)}
          className="rounded-xl border border-neutral-100 bg-neutral-50 px-4 py-3"
        />
      </div>

      <form
        onSubmit={onSubmit}
        onKeyDown={onKeyDown}
        noValidate
        className={cn(
          "bg-neutral-50 border border-neutral-100 rounded-xl p-4 grid grid-cols-5 gap-4",
          isEditing && "border-pagopa-primary/40",
        )}
      >
        {canEditInstitution && (
          <div className="col-span-5 flex items-center justify-end gap-2 -mb-2">
            {isEditing ? (
              <>
                <Button
                  type="button"
                  variant="destructive"
                  size="icon"
                  className="size-8"
                  onClick={cancelEditing}
                  disabled={isPending}
                  aria-label="Annulla modifiche"
                  title="Annulla modifiche (Esc)"
                >
                  <XIcon className="size-4" />
                </Button>
                <Button
                  type="submit"
                  variant="pagopaprimary"
                  size="icon"
                  className="size-8"
                  disabled={isPending}
                  aria-label="Salva modifiche"
                  title="Salva modifiche"
                >
                  {isPending ? (
                    <LoaderCircleIcon className="size-4 animate-spin" />
                  ) : (
                    <SaveIcon className="size-4" />
                  )}
                </Button>
              </>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-8"
                onClick={startEditing}
                aria-label="Modifica dati ente"
                title="Modifica dati ente"
              >
                <PencilIcon className="size-4" />
              </Button>
            )}
          </div>
        )}
        <InfoItem
          name="description"
          label="Ente"
          value={currentInstitution?.description}
          className="col-span-2"
          {...editableItemProps("description")}
          icon={<Landmark className="size-4 mr-2 text-muted-foreground" />}
        />
        <InfoItem
          name="zipCode"
          label="ZIP"
          value={currentInstitution?.zipCode}
          {...editableItemProps("zipCode")}
          icon={<ClipboardList className="size-4 mr-2 text-muted-foreground" />}
        />

        <InfoItem
          name="type"
          label="Tipo"
          value={
            currentInstitution?.onboarding.find(
              (onboard) => onboard.productId === currentProduct?.productId,
            )?.institutionType || ""
          }
          icon={<Settings className="size-4 mr-2 text-muted-foreground" />}
        />
        <InfoItem
          name="vatNumber"
          label="Codice fiscale"
          value={currentInstitution?.taxCode}
          icon={<ClipboardType className="size-4 mr-2 text-muted-foreground" />}
        />
        <InfoItem
          name="digitalAddress"
          label="PEC"
          value={currentInstitution?.digitalAddress}
          className="col-span-2"
          {...editableItemProps("digitalAddress")}
          icon={<Mail className="size-4 mr-2 text-muted-foreground" />}
        />
        <InfoItem
          name="address"
          label="Indirizzo"
          value={currentInstitution?.address}
          {...editableItemProps("address")}
          icon={<MapPin className="size-4 mr-2 text-muted-foreground" />}
        />
        <InfoItem
          name="origin"
          label="Origin"
          value={currentProduct?.origin || ""}
          {...editableItemProps("origin")}
          options={apiOriginValues}
          icon={<Locate className="size-4 mr-2 text-muted-foreground" />}
        />
        <InfoItem
          name="originId"
          label="Origin ID"
          value={currentProduct?.originId || ""}
          {...editableItemProps("originId")}
          icon={<Fingerprint className="size-4 mr-2 text-muted-foreground" />}
        />
        {currentInstitution?.paymentServiceProvider && (
          <>
            <InfoItem
              name="legalRegisterName"
              label="Legal Register Name"
              className="col-span-2"
              value={
                currentInstitution?.paymentServiceProvider?.legalRegisterName
              }
            />
            <InfoItem
              name="abicode"
              label="ABI Code"
              value={currentInstitution?.paymentServiceProvider?.abiCode}
            />
            <InfoItem
              name="businessRegisterNumber"
              label="Business Register Number"
              value={
                currentInstitution?.paymentServiceProvider
                  ?.businessRegisterNumber
              }
            />
            <InfoItem
              name="legalRegisterNumber"
              label="Legal Register Number"
              value={
                currentInstitution?.paymentServiceProvider?.legalRegisterNumber
              }
            />

            <InfoItem
              name="vatNumberGroup"
              label="VAT Number Group"
              value={
                currentInstitution?.paymentServiceProvider?.vatNumberGroup
                  ? "true"
                  : "false"
              }
            />
          </>
        )}
        {currentInstitution?.onboarding.find(
          (onboard) => onboard.productId === currentProduct?.productId,
        )?.isAggregator && (
          <Badge
            variant="default"
            className="col-span-5 px-2 py-1 mt-2 bg-pagopa-primary text-white font-medium"
          >
            Ente Aggregatore
          </Badge>
        )}

        {canEditInstitution && (
          <ConfirmChanges
            open={confirmChangesDialogOpen}
            onOpenChange={setConfigChangesDialogOpen}
            isPending={isPending}
            onConfirm={(sendToQueue) => {
              const redirectUrl = isPNPG
                ? `/dashboard/pnpg/${currentInstitution?.taxCode}?institution=${currentInstitution?.id}&product=${currentProduct?.productId}`
                : `/dashboard/overview/${currentInstitution?.taxCode}?institution=${currentInstitution?.id}&product=${currentProduct?.productId}`;
              const formData = new FormData();
              formData.append("redirect", redirectUrl);
              formData.append("institutionId", currentInstitution?.id || "");
              formData.append("address", valuesFromStore.address);
              formData.append("description", valuesFromStore.description);
              formData.append("digitalAddress", valuesFromStore.digitalAddress);
              formData.append("zipCode", valuesFromStore.zipCode);
              formData.append("sendToQueue", String(sendToQueue));
              formData.append("onboarding", currentProduct?.tokenId || "");
              formData.append(
                "onboardings",
                JSON.stringify(
                  currentInstitution?.onboarding.map((item) => ({
                    productId: item.productId as string,
                    vatNumber: item.billing?.vatNumber as string,
                    origin:
                      item.productId === currentProduct?.productId
                        ? valuesFromStore.origin
                        : (item.origin as string),
                    originId:
                      item.productId === currentProduct?.productId
                        ? valuesFromStore.originId
                        : (item.originId as string),
                  })) || [],
                ),
              );

              startTransition(() => action(formData));
            }}
            changes={changes}
          />
        )}
      </form>
    </section>
  );
}

// Applied when the dropdown has more than one option, so it doesn't look disabled.
const ACTIVE_SELECT_TRIGGER_CLASS =
  "bg-white text-foreground data-[placeholder]:text-foreground border-pagopa-primary/60! cursor-pointer hover:bg-pagopa-secondary/20 hover:border-pagopa-primary! [&>svg]:opacity-100 [&_svg:not([class*='text-'])]:text-pagopa-primary";

function InstitutionSelect({
  institutions,
  currentInstitution,
  setCurrentInstitution,
  onUpdateProduct = () => {},
  disabled = false,
}: {
  institutions: Array<Institution>;
  currentInstitution: Institution | null;
  setCurrentInstitution: Dispatch<SetStateAction<Institution | null>>;
  onUpdateProduct: (product: Product) => void;
  disabled?: boolean;
}) {
  const isInteractive = institutions.length > 1 && !disabled;

  return (
    <Select
      onValueChange={(value) => {
        const institution =
          institutions.find((institution) => institution.id === value) || null;
        if (institution) {
          setCurrentInstitution(institution);
          onUpdateProduct(institution.onboarding.at(0) as Product);
        }
      }}
    >
      <SelectTrigger
        className={cn(
          "shadow-none p-0 focus-visible:ring-0 bg-neutral-100 px-3 border border-neutral-200!",
          isInteractive && ACTIVE_SELECT_TRIGGER_CLASS,
        )}
        disabled={!isInteractive}
      >
        <p className="text-lg max-w-[200px] whitespace-nowrap overflow-hidden text-ellipsis">
          {currentInstitution?.description}
        </p>
      </SelectTrigger>

      <SelectContent>
        {institutions.map((institution) => (
          <SelectItem key={institution.id} value={institution.id}>
            <p className="max-w-[200px] whitespace-nowrap overflow-hidden text-ellipsis">
              {institution.description}
            </p>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function ProductSelect({
  products = [],
  currentProduct,
  setCurrentProduct,
  isPending = false,
  disabled = false,
}: {
  products?: Array<Product>;
  currentProduct: Product | null;
  setCurrentProduct: Dispatch<SetStateAction<Product | null>>;
  isPending?: boolean;
  disabled?: boolean;
}) {
  const isInteractive = products.length > 1 && !disabled;

  return (
    <Select
      onValueChange={(value) => {
        setCurrentProduct(
          products.find(
            (product) =>
              product.productId === value.split(" ")[0] &&
              product.tokenId === value.split(" ")[1],
          ) || null,
        );
      }}
    >
      <SelectTrigger
        className={cn(
          "shadow-none p-0 focus-visible:ring-0 bg-neutral-100 px-2 border border-neutral-200! min-w-[170px]",
          isInteractive && ACTIVE_SELECT_TRIGGER_CLASS,
          isPending && "[&>svg:nth-of-type(2)]:hidden",
        )}
        disabled={isPending || !isInteractive}
      >
        <p className="text-base">
          {currentProduct?.productId
            ? PRODUCT_MAP[currentProduct?.productId] ||
              currentProduct?.productId
            : currentProduct?.productId}
        </p>

        {isPending && (
          <LoaderCircleIcon className="size-3.5 opacity-60 animate-spin" />
        )}
      </SelectTrigger>

      <SelectContent align="center">
        {products.map((product) => (
          <SelectItem
            key={`${product.productId} ${product.tokenId}`}
            value={`${product.productId} ${product.tokenId}`}
          >
            {PRODUCT_MAP[product.productId] || product.productId}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
