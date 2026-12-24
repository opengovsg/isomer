import type { IsomerAdminRole } from "~prisma/generated/generatedEnums"
import { trpc } from "~/utils/trpc"

interface UseIsUserIsomerAdminProps {
  roles: IsomerAdminRole[]
  enabled?: boolean
}

export const useIsUserIsomerAdmin = ({
  roles,
  enabled,
}: UseIsUserIsomerAdminProps) => {
  const {
    data: isAdmin,
    isLoading,
    isSuccess,
  } = trpc.user.isIsomerAdmin.useQuery({ roles }, { retry: false, enabled })

  return { isAdmin: isAdmin ?? false, isLoading, isSuccess }
}
