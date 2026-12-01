import { expect, test } from "vitest";
import { commitRotatedListingImage, type ListingImagePort } from "./store";

const userId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const listingId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const imageId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const objectId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const previousPath = `${userId}/${listingId}/old.jpg`;
const nextPath = `${userId}/${listingId}/${objectId}.jpg`;

test("rotating a stored image uploads a new path, updates the row, then drops the old object", async () => {
  const calls: string[] = [];
  const port = fake({
    upload: async (path) => {
      calls.push(`upload ${path}`);
      return { error: null };
    },
    updateStoragePath: async (id, listing, path) => {
      calls.push(`update ${id} ${listing} ${path}`);
      return { error: null };
    },
    remove: async (paths) => {
      calls.push(`remove ${paths.join(",")}`);
      return { error: null };
    },
  });
  const saved = await commitRotatedListingImage(port, base());
  expect(saved.storagePath).toBe(nextPath);
  expect(saved.storagePath).not.toBe(previousPath);
  expect(saved.previewUrl).toBe(`https://cdn.example/${nextPath}`);
  expect(calls).toEqual([
    `upload ${nextPath}`,
    `update ${imageId} ${listingId} ${nextPath}`,
    `remove ${previousPath}`,
  ]);
});

test("a failed upload leaves the stored image untouched", async () => {
  const calls: string[] = [];
  const port = fake({
    upload: async () => ({ error: "full" }),
    updateStoragePath: async () => {
      calls.push("update");
      return { error: null };
    },
    remove: async () => {
      calls.push("remove");
      return { error: null };
    },
  });
  await expect(commitRotatedListingImage(port, base())).rejects.toThrow(/rotate_upload_failed/);
  expect(calls).toEqual([]);
});

test("a failed database update deletes the new object and keeps the old one", async () => {
  const removed: string[][] = [];
  const port = fake({
    upload: async () => ({ error: null }),
    updateStoragePath: async () => ({ error: "denied" }),
    remove: async (paths) => {
      removed.push(paths);
      throw new Error("cleanup failed");
    },
  });
  await expect(commitRotatedListingImage(port, base())).rejects.toThrow(/rotate_update_failed/);
  expect(removed).toEqual([[nextPath]]);
});

test("a failed cleanup of the old object still keeps the new path", async () => {
  const port = fake({
    upload: async () => ({ error: null }),
    updateStoragePath: async () => ({ error: null }),
    remove: async () => ({ error: "gone" }),
  });
  const saved = await commitRotatedListingImage(port, base());
  expect(saved.storagePath).toBe(nextPath);
});

test("a path outside the owner folder is not deleted", async () => {
  const removed: string[][] = [];
  const port = fake({
    upload: async () => ({ error: null }),
    updateStoragePath: async () => ({ error: null }),
    remove: async (paths) => {
      removed.push(paths);
      return { error: null };
    },
  });
  const saved = await commitRotatedListingImage(port, { ...base(), previousPath: `other-user/${listingId}/secret.jpg` });
  expect(saved.storagePath).toBe(nextPath);
  expect(removed).toEqual([]);
});

function base() {
  return {
    userId,
    listingId,
    imageId,
    previousPath,
    bytes: Uint8Array.from([1, 2, 3]),
    contentType: "image/jpeg" as const,
    objectId,
  };
}

function fake(impl: Omit<ListingImagePort, "publicUrl">): ListingImagePort {
  return {
    ...impl,
    publicUrl: (path) => `https://cdn.example/${path}`,
  };
}
