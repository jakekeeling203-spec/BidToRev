"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import ConfirmDialog, { type ConfirmRequest } from "@/app/components/ConfirmDialog";

type Photo = { id: string; url: string; caption: string | null; createdAt: string };

export default function JobPhotos({ jobId, initialPhotos }: { jobId: string; initialPhotos: Photo[] }) {
  const [photos, setPhotos] = useState<Photo[]>(initialPhotos);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => setPhotos(initialPhotos), [initialPhotos]);

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setUploading(true);
    setMessage(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch(`/api/crm/jobs/${jobId}/photos`, { method: "POST", body: formData });
      const payload = await response.json() as { photo?: Photo; error?: string };
      if (!response.ok || !payload.photo) throw new Error(payload.error ?? "Could not upload photo");
      setPhotos((current) => [payload.photo as Photo, ...current]);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not upload photo");
    } finally {
      setUploading(false);
    }
  }

  async function deletePhoto(photoId: string) {
    setMessage(null);
    try {
      const response = await fetch(`/api/crm/jobs/${jobId}/photos/${photoId}`, { method: "DELETE" });
      const payload = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not delete photo");
      setPhotos((current) => current.filter((photo) => photo.id !== photoId));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not delete photo");
    }
  }

  return <div className="job-photos">
    <div className="job-photos-heading"><h3>Photos</h3><button type="button" className="text-button" disabled={uploading} onClick={() => fileInputRef.current?.click()}>{uploading ? "Uploading..." : "+ Add photo"}</button><input ref={fileInputRef} type="file" accept="image/*" hidden onChange={handleFileChange} /></div>
    {photos.length === 0 ? <p className="modal-service">No photos yet.</p> : <div className="job-photos-grid">{photos.map((photo) => <div className="job-photo-thumb" key={photo.id}><img src={photo.url} alt={photo.caption ?? "Job photo"} /><button type="button" className="job-photo-delete" aria-label="Delete photo" onClick={() => setConfirmRequest({ message: "Delete this photo?", danger: true, confirmLabel: "Delete", onConfirm: () => deletePhoto(photo.id) })}><X size={12} /></button></div>)}</div>}
    {message && <p className="form-error">{message}</p>}
    {confirmRequest && <ConfirmDialog request={confirmRequest} onDismiss={() => setConfirmRequest(null)} />}
  </div>;
}
