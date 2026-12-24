import { Box } from "@chakra-ui/react"
import { useAutoAnimate } from "@formkit/auto-animate/react"

import { BuildingScreen } from "./BuildingScreen"
import {
  CreatePageFlowStates,
  useCreatePageWizard,
} from "./CreatePageWizardContext"
import { CreatePageDetailsScreen } from "./DetailsScreen"
import { CreatePageLayoutScreen } from "./LayoutScreen"
import { CreatePageStartScreen } from "./StartScreen"

/**
 * @preconditions Requires CreateFormWizardProvider parent
 * Display screen content depending on the current step (with animation).
 */
export const CreatePageModalScreen = () => {
  const { currentStep, build } = useCreatePageWizard()
  const [parent] = useAutoAnimate()
  return (
    <Box
      display="flex"
      flexDir="column"
      flex={1}
      overflow="hidden"
      ref={parent}
    >
      {build ? (
        <BuildingScreen build={build} />
      ) : (
        <>
          {currentStep === CreatePageFlowStates.Start && (
            <CreatePageStartScreen />
          )}
          {currentStep === CreatePageFlowStates.Details && (
            <CreatePageDetailsScreen />
          )}
          {currentStep === CreatePageFlowStates.Layout && (
            <CreatePageLayoutScreen />
          )}
        </>
      )}
    </Box>
  )
}
