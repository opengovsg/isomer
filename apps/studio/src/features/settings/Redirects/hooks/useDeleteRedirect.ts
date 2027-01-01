import { trpc } from "~/utils/trpc"

export function useDeleteRedirect() {
  const utils = trpc.useUtils()
  const { mutate, isPending } = trpc.redirect.delete.useMutation({
    onSuccess: () => void utils.redirect.invalidate(),
  })
  return { mutate, isPending }
}
