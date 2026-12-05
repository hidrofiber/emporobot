import type { SupabaseClient } from "@supabase/supabase-js";
import type { CategoryId } from "@/lib/catalog";
import type { ConditionCode, ShippingKey } from "@/lib/sample-catalog";
import {
  composeDescription,
  joinPlace,
  majorToMinor,
  minorToMajor,
  splitPlace,
  type ListingCurrency,
  type ListingForm,
  type VatMode,
} from "./form";
import { storageObjectPath } from "./prepare";
import type { ProductSafety } from "@/lib/traders/fields";

export type ListingImageContentType = "image/jpeg" | "image/png" | "image/webp";

export type ListingImageDraft = {
  /** Stabil über Drehen und neue Vorschau-URLs, damit der Fokus auf der Karte bleibt. */
  localKey: string;
  id: string | null;
  name: string;
  storagePath: string | null;
  previewUrl: string;
  bytes: Uint8Array | null;
  contentType: ListingImageContentType | null;
  isCover: boolean;
};

export type ListingImagePort = {
  upload(path: string, bytes: Uint8Array, contentType: string): Promise<{ error: string | null }>;
  updateStoragePath(imageId: string, listingId: string, path: string): Promise<{ error: string | null }>;
  remove(paths: string[]): Promise<{ error: string | null }>;
  publicUrl(path: string): string;
};

export type OwnedListing = {
  id: string;
  title: string;
  status: string;
  category: string;
  categoryLabel: string;
  priceMinor: number;
  currency: string;
  updatedAt: string;
  coverUrl: string | null;
};

type ImageRow = {
  id: string;
  storage_path: string;
  file_name: string;
  position: number;
  is_cover: boolean;
};

const LISTING_COLUMNS =
  "id, title, status, manufacturer, model, year, operating_hours, is_new, offer_type, condition_code, price_amount_minor, price_currency, vat_mode, viewing_available, location_country, location_city, postal_code, shipping_options, payload, reach_runtime, controller_accessories, maintenance_proof, defects_disclosure, known_defects, self_disclosure_confirmed, updated_at, category_id, categories(slug, name_de, name_en)";

export async function listOwnedListings(
  supabase: SupabaseClient,
  userId: string,
  locale: "de" | "en",
): Promise<OwnedListing[]> {
  const { data, error } = await supabase
    .from("listings")
    .select(`${LISTING_COLUMNS}, listing_images(storage_path, is_cover, position)`)
    .eq("seller_id", userId)
    .order("updated_at", { ascending: false });
  if (error) throw new Error("listings_failed");
  return (data ?? []).map((row) => {
    const record = row as Record<string, unknown>;
    const images = Array.isArray(record.listing_images) ? (record.listing_images as ImageRow[]) : [];
    const cover = [...images].sort((left, right) => Number(right.is_cover) - Number(left.is_cover) || left.position - right.position)[0];
    const category = categoryOf(record.categories);
    return {
      id: String(record.id),
      title: String(record.title ?? ""),
      status: String(record.status ?? "draft"),
      category: category?.slug ?? "",
      categoryLabel: locale === "de" ? category?.name_de ?? "" : category?.name_en ?? "",
      priceMinor: Number(record.price_amount_minor ?? 0),
      currency: String(record.price_currency ?? "EUR").trim(),
      updatedAt: String(record.updated_at ?? ""),
      coverUrl: cover ? publicImageUrl(supabase, cover.storage_path) : null,
    };
  });
}

export async function setOwnedStatus(supabase: SupabaseClient, id: string, status: "published" | "paused" | "draft") {
  const { data, error } = await supabase.from("listings").update({ status }).eq("id", id).select("status").single();
  if (error) throw new Error("status_failed");
  return String((data as { status?: string }).status ?? status);
}

export async function deleteOwnedListing(supabase: SupabaseClient, userId: string, id: string) {
  const { data } = await supabase.from("listing_images").select("storage_path").eq("listing_id", id);
  const paths = (data ?? [])
    .map((row) => String((row as { storage_path?: string }).storage_path ?? ""))
    .filter((path) => path.startsWith(`${userId}/`));
  if (paths.length > 0) await supabase.storage.from("listing-images").remove(paths);
  const { error } = await supabase.from("listings").delete().eq("id", id).eq("seller_id", userId);
  if (error) throw new Error("delete_failed");
}

export async function loadOwnedListing(supabase: SupabaseClient, id: string): Promise<{ form: ListingForm; images: ListingImageDraft[]; status: string } | null> {
  const { data, error } = await supabase
    .from("listings")
    .select(`${LISTING_COLUMNS}, listing_images(id, storage_path, file_name, position, is_cover)`)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("listing_failed");
  if (!data) return null;
  const record = data as Record<string, unknown>;
  const category = categoryOf(record.categories);
  const shipping = shippingOf(record.shipping_options);
  const images = (Array.isArray(record.listing_images) ? (record.listing_images as ImageRow[]) : [])
    .slice()
    .sort((left, right) => left.position - right.position)
    .map((image) => ({
      localKey: image.id,
      id: image.id,
      name: image.file_name || image.storage_path.split("/").pop() || "image",
      storagePath: image.storage_path,
      previewUrl: publicImageUrl(supabase, image.storage_path),
      bytes: null,
      contentType: null,
      isCover: image.is_cover,
    }));
  if (images.length > 0 && !images.some((image) => image.isCover)) images[0]!.isCover = true;
  return {
    status: String(record.status ?? "draft"),
    images,
    form: {
      category: (category?.slug as CategoryId) || "industrial",
      title: text(record.title),
      manufacturer: text(record.manufacturer),
      model: text(record.model),
      offerType: record.offer_type === "new" ? "new" : "used",
      condition: (text(record.condition_code) || "good_used") as ConditionCode,
      year: record.year == null ? "" : String(record.year),
      operatingHours: record.operating_hours == null ? "" : String(record.operating_hours),
      price: minorToMajor(Number(record.price_amount_minor ?? 0)),
      currency: (text(record.price_currency).trim() || "EUR") as ListingCurrency,
      vatMode: (text(record.vat_mode) || "private_no_vat") as VatMode,
      country: text(record.location_country) || "DE",
      place: joinPlace(text(record.location_city), text(record.postal_code) || null),
      shipping,
      viewing: record.viewing_available === true,
      payload: text(record.payload),
      reachRuntime: text(record.reach_runtime),
      controller: text(record.controller_accessories),
      maintenance: text(record.maintenance_proof),
      defects: text(record.defects_disclosure) || text(record.known_defects),
      disclosure: record.self_disclosure_confirmed === true,
    },
  };
}

export async function saveOwnedListing(input: {
  supabase: SupabaseClient;
  userId: string;
  locale: "de" | "en";
  listingId: string | null;
  currentStatus: string | null;
  mode: "draft" | "publish";
  form: ListingForm;
  images: ListingImageDraft[];
  safety?: ProductSafety | null;
}) {
  await ensureProfile(input.supabase, input.userId, input.locale);
  const categoryId = await categoryIdFor(input.supabase, input.form.category);
  const place = splitPlace(input.form.place);
  const minor = majorToMinor(input.form.price) ?? 0;
  const fallback = input.locale === "de" ? "Entwurf" : "Draft";
  const payload = {
    category_id: categoryId,
    title: input.form.title.trim() || fallback,
    description: composeDescription(input.form, fallback),
    manufacturer: input.form.manufacturer.trim(),
    model: input.form.model.trim(),
    offer_type: input.form.offerType,
    condition_code: input.form.offerType === "new" ? "new" : input.form.condition === "new" ? "like_new" : input.form.condition,
    is_new: input.form.offerType === "new",
    year: /^\d+$/.test(input.form.year.trim()) ? Number(input.form.year) : null,
    operating_hours: /^\d+$/.test(input.form.operatingHours.trim()) ? Number(input.form.operatingHours) : null,
    price_amount_minor: minor,
    price_currency: input.form.currency,
    vat_mode: input.form.vatMode,
    viewing_available: input.form.viewing,
    location_country: input.form.country || "DE",
    location_city: place.city,
    postal_code: place.postal,
    shipping_options: [input.form.shipping],
    payload: input.form.payload.trim(),
    reach_runtime: input.form.reachRuntime.trim(),
    controller_accessories: input.form.controller.trim(),
    maintenance_proof: input.form.maintenance.trim(),
    defects_disclosure: input.form.defects.trim(),
    known_defects: input.form.defects.trim(),
    self_disclosure_confirmed: input.form.disclosure,
  };
  let id = input.listingId;
  if (!id) {
    const inserted = await input.supabase
      .from("listings")
      .insert({ ...payload, seller_id: input.userId, status: "draft" })
      .select("id")
      .single();
    if (inserted.error || !inserted.data) throw new Error("save_failed");
    id = String((inserted.data as { id: string }).id);
  } else {
    const { error } = await input.supabase.from("listings").update(payload).eq("id", id).eq("seller_id", input.userId);
    if (error) throw new Error("save_failed");
  }
  await syncImages(input.supabase, input.userId, id, input.images);
  if (input.safety) await saveProductSafety(input.supabase, id, input.safety);
  const nextStatus =
    input.mode === "publish"
      ? "published"
      : input.currentStatus === "pending_review"
        ? "pending_review"
        : "draft";
  const { data, error } = await input.supabase.from("listings").update({ status: nextStatus }).eq("id", id).select("status").single();
  if (error) throw new Error(error.message || "save_failed");
  return { id, status: String((data as { status?: string }).status ?? nextStatus) };
}

export async function loadSellerReviewHint(supabase: SupabaseClient, userId: string, listingId: string | null) {
  const profile = await supabase
    .from("profiles")
    .select("seller_type, created_at, company_name, legal_form, street, postal_code, city, country, trader_email, offers_lawful_goods")
    .eq("id", userId)
    .maybeSingle();
  if (profile.error) throw new Error("profile_failed");
  let query = supabase.from("listings").select("id", { count: "exact", head: true }).eq("seller_id", userId).eq("status", "published");
  if (listingId) query = query.neq("id", listingId);
  const count = await query;
  const row = profile.data as Record<string, unknown> | null;
  return {
    sellerType: text(row?.seller_type) || null,
    createdAt: row?.created_at ? String(row.created_at) : null,
    otherPublished: count.count ?? 0,
    traderReady: traderRowReady(row),
  };
}

function traderRowReady(row: Record<string, unknown> | null) {
  if (!row || text(row.seller_type) !== "haendler") return true;
  return Boolean(
    text(row.company_name).trim() &&
      text(row.legal_form).trim() &&
      text(row.street).trim() &&
      text(row.postal_code).trim() &&
      text(row.city).trim() &&
      /^[A-Z]{2}$/.test(text(row.country).trim()) &&
      text(row.trader_email).includes("@") &&
      row.offers_lawful_goods === true,
  );
}

async function saveProductSafety(supabase: SupabaseClient, listingId: string, safety: ProductSafety) {
  const payload = {
    listing_id: listingId,
    manufacturer_name: safety.manufacturerName.trim(),
    manufacturer_address: safety.manufacturerAddress.trim(),
    manufacturer_contact: safety.manufacturerContact.trim(),
    manufacturer_in_eu: safety.manufacturerInEu,
    eu_responsible_name: safety.euResponsibleName.trim() || null,
    eu_responsible_address: safety.euResponsibleAddress.trim() || null,
    eu_responsible_contact: safety.euResponsibleContact.trim() || null,
    product_identifier: safety.productIdentifier.trim(),
    safety_warnings: safety.safetyWarnings.trim(),
    weee_registration: safety.weeeRegistration.trim() || null,
    lucid_number: safety.lucidNumber.trim() || null,
    updated_at: new Date().toISOString(),
  };
  const saved = await supabase.from("listing_product_safety").upsert(payload, { onConflict: "listing_id" });
  if (saved.error) throw new Error(saved.error.message || "save_failed");
}

/**
 * Ersetzt ein schon gespeichertes Bild durch eine neue Datei.
 * Der Pfad ist eine neue UUID im selben Ordner, damit CDN und Browser die
 * gedrehte Fassung nicht aus dem Cache des alten Objekts liefern.
 * Das alte Objekt wird erst gelöscht, wenn die Zeile auf den neuen Pfad zeigt.
 * Schlägt das Update fehl, bleibt das alte Objekt liegen.
 */
export async function commitRotatedListingImage(
  port: ListingImagePort,
  input: {
    userId: string;
    listingId: string;
    imageId: string;
    previousPath: string;
    bytes: Uint8Array;
    contentType: ListingImageContentType;
    objectId?: string;
  },
): Promise<{ storagePath: string; previewUrl: string }> {
  const nextPath = storageObjectPath(input.userId, input.listingId, input.contentType, input.objectId ?? crypto.randomUUID());
  const uploaded = await port.upload(nextPath, input.bytes, input.contentType);
  if (uploaded.error) throw new Error("rotate_upload_failed");
  const updated = await port.updateStoragePath(input.imageId, input.listingId, nextPath);
  if (updated.error) {
    await port.remove([nextPath]).catch(() => undefined);
    throw new Error("rotate_update_failed");
  }
  if (canDropReplacedObject(input.userId, input.previousPath, nextPath)) {
    await port.remove([input.previousPath]).catch(() => undefined);
  }
  return { storagePath: nextPath, previewUrl: port.publicUrl(nextPath) };
}

export function listingImagePort(supabase: SupabaseClient): ListingImagePort {
  return {
    async upload(path, bytes, contentType) {
      const uploaded = await supabase.storage.from("listing-images").upload(path, bytes, {
        contentType,
        upsert: false,
      });
      return { error: uploaded.error ? uploaded.error.message : null };
    },
    async updateStoragePath(imageId, listingId, path) {
      const updated = await supabase
        .from("listing_images")
        .update({ storage_path: path })
        .eq("id", imageId)
        .eq("listing_id", listingId)
        .select("id");
      if (updated.error) return { error: updated.error.message };
      if (!updated.data || updated.data.length === 0) return { error: "not_updated" };
      return { error: null };
    },
    async remove(paths) {
      const removed = await supabase.storage.from("listing-images").remove(paths);
      return { error: removed.error ? removed.error.message : null };
    },
    publicUrl(path) {
      return publicImageUrl(supabase, path);
    },
  };
}

function canDropReplacedObject(userId: string, previousPath: string, nextPath: string) {
  return previousPath !== nextPath && previousPath.startsWith(`${userId}/`) && !previousPath.includes("..");
}

async function syncImages(supabase: SupabaseClient, userId: string, listingId: string, images: ListingImageDraft[]) {
  const existing = await supabase.from("listing_images").select("id, storage_path").eq("listing_id", listingId);
  if (existing.error) throw new Error("images_failed");
  const keep = new Set(images.map((image) => image.id).filter((id): id is string => Boolean(id)));
  const removed = (existing.data ?? []).filter((row) => !keep.has(String((row as { id: string }).id)));
  const removedPaths = removed
    .map((row) => String((row as { storage_path?: string }).storage_path ?? ""))
    .filter((path) => path.startsWith(`${userId}/`));
  if (removedPaths.length > 0) await supabase.storage.from("listing-images").remove(removedPaths);
  if (removed.length > 0) {
    const { error } = await supabase.from("listing_images").delete().in(
      "id",
      removed.map((row) => String((row as { id: string }).id)),
    );
    if (error) throw new Error("images_failed");
  }
  if (images.some((image) => image.id)) {
    const cleared = await supabase.from("listing_images").update({ is_cover: false }).eq("listing_id", listingId);
    if (cleared.error) throw new Error("images_failed");
  }
  const coverIndex = Math.max(0, images.findIndex((image) => image.isCover));
  for (let index = 0; index < images.length; index += 1) {
    const image = images[index]!;
    const isCover = index === coverIndex;
    if (image.id && image.storagePath) {
      const { error } = await supabase
        .from("listing_images")
        .update({ position: index, is_cover: isCover, file_name: image.name })
        .eq("id", image.id);
      if (error) throw new Error("images_failed");
      continue;
    }
    if (!image.bytes || !image.contentType) continue;
    const path = storageObjectPath(userId, listingId, image.contentType);
    const uploaded = await supabase.storage.from("listing-images").upload(path, image.bytes, {
      contentType: image.contentType,
      upsert: false,
    });
    if (uploaded.error) throw new Error("upload_failed");
    const inserted = await supabase.from("listing_images").insert({
      listing_id: listingId,
      storage_path: path,
      file_name: image.name.slice(0, 180),
      position: index,
      is_cover: isCover,
    });
    if (inserted.error) throw new Error("images_failed");
  }
}

async function ensureProfile(supabase: SupabaseClient, userId: string, locale: "de" | "en") {
  const existing = await supabase.from("profiles").select("id").eq("id", userId).maybeSingle();
  if (existing.error) throw new Error("profile_failed");
  if (existing.data) return;
  const user = await supabase.auth.getUser();
  const email = user.data.user?.email ?? "";
  const local = email.split("@")[0]?.replace(/[^0-9A-Za-zÄÖÜäöüß ._'-]/g, "").trim().slice(0, 80);
  const { error } = await supabase.from("profiles").insert({
    id: userId,
    display_name: local || (locale === "de" ? "Konto" : "Account"),
    seller_type: "privat",
    country: "DE",
    locale,
    display_currency: "EUR",
  });
  if (error) throw new Error("profile_failed");
}

async function categoryIdFor(supabase: SupabaseClient, slug: string) {
  const { data, error } = await supabase.from("categories").select("id").eq("slug", slug).maybeSingle();
  if (error || !data?.id) throw new Error("category_failed");
  return String(data.id);
}

function categoryOf(value: unknown): { slug: string; name_de: string; name_en: string } | null {
  const row = Array.isArray(value) ? value[0] : value;
  if (!row || typeof row !== "object") return null;
  const record = row as { slug?: string; name_de?: string; name_en?: string };
  if (!record.slug) return null;
  return { slug: record.slug, name_de: record.name_de ?? record.slug, name_en: record.name_en ?? record.slug };
}

function shippingOf(value: unknown): ShippingKey {
  const list = Array.isArray(value) ? value : [];
  const key = String(list[0] ?? "pickup");
  if (key === "eu" || key === "worldwide" || key === "pickup" || key === "both" || key === "pickup_freight") return key;
  return "pickup";
}

function publicImageUrl(supabase: SupabaseClient, path: string) {
  return supabase.storage.from("listing-images").getPublicUrl(path).data.publicUrl;
}

function text(value: unknown) {
  return typeof value === "string" ? value : value == null ? "" : String(value);
}
