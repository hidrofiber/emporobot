import type { Locale } from "@/i18n/routing";
import type { ListingImageDraft } from "@/lib/listings/store";

function tx(locale: Locale, de: string, en: string) {
  return locale === "de" ? de : en;
}

export function ListingPhotoStep({
  locale,
  fileId,
  images,
  note,
  rotatingKey,
  onAdd,
  onChange,
  onRotate,
}: {
  locale: Locale;
  fileId: string;
  images: ListingImageDraft[];
  note: string;
  rotatingKey: string | null;
  onAdd: (files: FileList) => void;
  onChange: (images: ListingImageDraft[]) => void;
  onRotate: (localKey: string) => void;
}) {
  function move(index: number, delta: number) {
    const next = index + delta;
    if (next < 0 || next >= images.length) return;
    const copy = images.slice();
    const [item] = copy.splice(index, 1);
    copy.splice(next, 0, item!);
    onChange(copy);
  }
  return (
    <>
      <div
        className="drop"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          if (event.dataTransfer.files.length > 0) onAdd(event.dataTransfer.files);
        }}
      >
        <p>{tx(locale, "Fotos hierher ziehen oder auswählen. Höchstens 10 Bilder, JPEG, PNG oder WebP, höchstens 8 MB je Datei.", "Drag photos here or choose them. Up to 10 images, JPEG, PNG or WebP, up to 8 MB each.")}</p>
        <button type="button" className="btn btn-ghost shape-ctrl" onClick={() => document.getElementById(fileId)?.click()}>
          {tx(locale, "Fotos auswählen", "Choose photos")}
        </button>
        <input id={fileId} className="sr" tabIndex={-1} type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(event) => event.target.files && onAdd(event.target.files)} />
      </div>
      <p className="fhint">{tx(locale, "Standort- und Kamera-Metadaten (EXIF) werden beim Hochladen entfernt.", "Location and camera metadata (EXIF) are removed on upload.")}</p>
      {note ? (
        <p className="ferr" role="status" aria-live="polite">
          {note}
        </p>
      ) : null}
      <div className="photos">
        {images.map((image, index) => {
          const rotating = rotatingKey === image.localKey;
          return (
            <article key={image.localKey} className={image.isCover ? "ph is-cover" : "ph"}>
              {image.isCover ? <span className="cover-tag">{tx(locale, "Titelbild", "Cover")}</span> : null}
              <div className="ph-art">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={image.previewUrl} alt="" />
              </div>
              <span className="fn">{image.name}</span>
              <div className="ph-acts">
                <button type="button" className="btn btn-ghost shape-ctrl" aria-label={tx(locale, `${image.name} nach oben`, `Move ${image.name} up`)} disabled={rotatingKey !== null} onClick={() => move(index, -1)}>
                  {tx(locale, "Hoch", "Up")}
                </button>
                <button type="button" className="btn btn-ghost shape-ctrl" aria-label={tx(locale, `${image.name} nach unten`, `Move ${image.name} down`)} disabled={rotatingKey !== null} onClick={() => move(index, 1)}>
                  {tx(locale, "Runter", "Down")}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost shape-ctrl"
                  data-rotate={image.localKey}
                  aria-label={
                    rotating
                      ? tx(locale, `${image.name} wird gedreht`, `Rotating ${image.name}`)
                      : tx(locale, `${image.name} um 90° drehen`, `Rotate ${image.name} 90°`)
                  }
                  aria-busy={rotating ? true : undefined}
                  disabled={rotatingKey !== null}
                  onClick={() => onRotate(image.localKey)}
                >
                  {tx(locale, "90° drehen", "Rotate 90°")}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost shape-ctrl"
                  disabled={rotatingKey !== null}
                  onClick={() => onChange(images.map((item) => ({ ...item, isCover: item.localKey === image.localKey })))}
                >
                  {tx(locale, "Als Titelbild", "Use as cover")}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost shape-ctrl"
                  aria-label={tx(locale, `${image.name} löschen`, `Delete ${image.name}`)}
                  disabled={rotatingKey !== null}
                  onClick={() => {
                    if (image.previewUrl.startsWith("blob:")) URL.revokeObjectURL(image.previewUrl);
                    const next = images.filter((item) => item.localKey !== image.localKey);
                    if (next.length > 0 && !next.some((item) => item.isCover)) next[0]!.isCover = true;
                    onChange(next);
                  }}
                >
                  {tx(locale, "Löschen", "Delete")}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}
