interface HandleUploadParams {
  file: File
  presignedPutUrl: string
  contentType: string
  contentDisposition: string
  ifMatch?: string
  ifNoneMatch?: string
  signal?: AbortSignal
}

// Use server-signed Content-Type and Content-Disposition so upload metadata
// cannot be overridden by the client (prevents stored XSS via type confusion).
export const handleAssetUpload = async ({
  file,
  presignedPutUrl,
  contentType,
  contentDisposition,
  ifMatch,
  ifNoneMatch,
  signal,
}: HandleUploadParams) => {
  const response = await fetch(presignedPutUrl, {
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": contentDisposition,
      ...(ifMatch && { "If-Match": ifMatch }),
      ...(ifNoneMatch && { "If-None-Match": ifNoneMatch }),
    },
    method: "PUT",
    body: file,
    signal,
  })

  const isPreconditionFailed =
    response.status === 409 || response.status === 412
  if (ifMatch && isPreconditionFailed) {
    throw new Error("Another upload replaced this file. Try again.")
  }
  if (ifNoneMatch && isPreconditionFailed) {
    throw new Error(
      "A file with this ID already exists. Choose a different file ID.",
    )
  }
  if (!response.ok) {
    const data = (await response.json()) as unknown as { error: string }
    throw new Error(data.error)
  }
}
