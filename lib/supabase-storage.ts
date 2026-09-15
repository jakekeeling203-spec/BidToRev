import { createClient } from "@supabase/supabase-js";

const BUCKET = "job-photos";

let bucketReady = false;

export function isSupabaseStorageConfigured() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

function getClient() {
  const url = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    throw new Error("Photo storage isn't configured yet. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  }
  return createClient(url, serviceRoleKey);
}

export async function uploadJobPhoto(storagePath: string, file: File) {
  const client = getClient();

  if (!bucketReady) {
    const { error: bucketError } = await client.storage.createBucket(BUCKET, { public: true });
    if (bucketError && !bucketError.message.toLowerCase().includes("already exists")) {
      throw new Error(`Could not prepare photo storage: ${bucketError.message}`);
    }
    bucketReady = true;
  }

  const { error } = await client.storage.from(BUCKET).upload(storagePath, file, { contentType: file.type, upsert: false });
  if (error) throw new Error(`Could not upload photo: ${error.message}`);
  const { data } = client.storage.from(BUCKET).getPublicUrl(storagePath);
  return data.publicUrl;
}

export async function deleteJobPhoto(storagePath: string) {
  const client = getClient();
  await client.storage.from(BUCKET).remove([storagePath]);
}
