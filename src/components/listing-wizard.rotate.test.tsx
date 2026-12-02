/**
 * @vitest-environment jsdom
 */
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

import { createElement } from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";
import { ListingWizard } from "@/components/listing-wizard";
import { emptyListingForm } from "@/lib/listings/form";

const { pending, rotateClockwiseBytes, loadOwnedListing } = vi.hoisted(() => {
  const pending: Array<(value: Uint8Array | null) => void> = [];
  return {
    pending,
    rotateClockwiseBytes: vi.fn(
      () =>
        new Promise<Uint8Array | null>((resolve) => {
          pending.push(resolve);
        }),
    ),
    loadOwnedListing: vi.fn(),
  };
});

vi.mock("@/components/listing-photo-step", () => ({
  ListingPhotoStep: ({ note, onRotate }: { note: string; onRotate: (localKey: string) => void }) =>
    createElement(
      "div",
      null,
      note ? createElement("p", null, note) : null,
      createElement(
        "button",
        {
          type: "button",
          "data-rotate": "img-1",
          onClick: () => {
            onRotate("img-1");
            onRotate("img-1");
          },
        },
        "rotate-burst",
      ),
    ),
}));

vi.mock("@/components/auth-provider", () => ({
  useAuth: () => ({
    enabled: true,
    ready: true,
    email: "ada@example.com",
    userId: "user-1",
    name: "Ada",
    signInWithGoogle: async () => undefined,
    signOut: async () => undefined,
  }),
}));

vi.mock("@/lib/supabase/browser", () => ({
  getSupabaseBrowserClient: () => ({ from: () => ({}) }),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("bearbeiten=listing-1"),
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children?: string }) => createElement("a", { href }, children),
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}));

vi.mock("@/lib/listings/store", () => ({
  loadOwnedListing: (...args: unknown[]) => loadOwnedListing(...args),
  loadSellerReviewHint: async () => ({ sellerType: null, createdAt: null, otherPublished: 1 }),
  saveOwnedListing: async () => {
    throw new Error("save should not run");
  },
  commitRotatedListingImage: async () => {
    throw new Error("commit should not run");
  },
  listingImagePort: () => ({}),
}));

vi.mock("@/lib/listings/prepare", () => ({
  prepareImageBytes: async (bytes: Uint8Array) => bytes,
  rotateClockwiseBytes: () => rotateClockwiseBytes(),
}));

let root: Root | null = null;

afterEach(() => {
  act(() => {
    root?.unmount();
  });
  root = null;
  document.body.innerHTML = "";
  pending.length = 0;
  rotateClockwiseBytes.mockClear();
  loadOwnedListing.mockReset();
});

test("a second rotate click in the same turn does not start a parallel rotation", async () => {
  URL.createObjectURL = vi.fn(() => "blob:rotated");
  URL.revokeObjectURL = vi.fn();
  loadOwnedListing.mockResolvedValue({
    status: "draft",
    form: {
      ...emptyListingForm(),
      title: "Arm",
      manufacturer: "Kuka",
      model: "KR 10",
      year: "2020",
      operatingHours: "12",
      price: "1500",
      place: "Berlin",
      defects: "Keine",
      disclosure: true,
    },
    images: [
      {
        localKey: "img-1",
        id: null,
        name: "arm.jpg",
        storagePath: null,
        previewUrl: "blob:preview",
        bytes: new Uint8Array([1, 2, 3]),
        contentType: "image/jpeg",
        isCover: true,
      },
    ],
  });

  const host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root?.render(createElement(ListingWizard, { locale: "de" }));
  });

  for (let attempt = 0; attempt < 20 && fieldValue("Titel") !== "Arm"; attempt += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
  expect(fieldValue("Titel")).toBe("Arm");

  await clickButton("Weiter");
  await clickButton("Weiter");
  await clickButton("Weiter");
  expect(document.querySelector("h2.step-title")?.textContent).toBe("Bilder");

  await clickButton("rotate-burst");
  expect(rotateClockwiseBytes).toHaveBeenCalledTimes(1);
  expect(pending).toHaveLength(1);

  await act(async () => {
    pending[0]?.(new Uint8Array([4, 5, 6]));
    await Promise.resolve();
    await Promise.resolve();
  });
  expect(document.body.textContent).not.toContain("Das Foto konnte nicht gedreht werden.");

  await clickButton("rotate-burst");
  expect(rotateClockwiseBytes).toHaveBeenCalledTimes(2);

  await act(async () => {
    pending[1]?.(null);
    await Promise.resolve();
    await Promise.resolve();
  });
  expect(document.body.textContent).toContain("Das Foto konnte nicht gedreht werden.");

  await clickButton("rotate-burst");
  expect(rotateClockwiseBytes).toHaveBeenCalledTimes(3);
});

function fieldValue(label: string) {
  const match = [...document.querySelectorAll("label")].find((node) => node.textContent?.trim() === label);
  const id = match?.getAttribute("for");
  const field = id ? document.getElementById(id) : null;
  if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) return field.value;
  return null;
}

async function clickButton(label: string) {
  const button = [...document.querySelectorAll("button")].find((node) => node.textContent?.trim() === label);
  expect(button, label).toBeTruthy();
  await act(async () => {
    button?.click();
  });
}
