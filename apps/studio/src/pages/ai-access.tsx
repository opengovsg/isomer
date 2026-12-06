import { AiAccessPage } from "~/features/ai-access/components/AiAccessPage"
import { type NextPageWithLayout } from "~/lib/types"
import { AuthenticatedLayout } from "~/templates/layouts/AuthenticatedLayout"

const AiAccess: NextPageWithLayout = () => <AiAccessPage />

AiAccess.getLayout = AuthenticatedLayout

export default AiAccess
