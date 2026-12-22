import {
  Button,
  CheckboxGroup,
  FormControl,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  VStack,
} from "@chakra-ui/react"
import {
  Checkbox,
  FormErrorMessage,
  FormLabel,
  PhoneNumberInput,
  useToast,
} from "@opengovsg/design-system-react"
import { useAtomValue, useSetAtom } from "jotai"
import { omit, xor } from "lodash-es"
import { useCallback, useEffect, useMemo } from "react"
import { Controller } from "react-hook-form"
import { BRIEF_TOAST_SETTINGS } from "~/constants/toast"
import { useZodForm } from "~/lib/form"
import { JobFunction, updateUserDetailsInputSchema } from "~/schemas/user"
import { trpc } from "~/utils/trpc"

import { updateProfileModalOpenAtom } from "../../atoms"
import { isKnownJobFunction, JOB_FUNCTION_OPTION_LABELS } from "../../constants"
import { useProfileDetailsStatus } from "../../useProfileDetailsStatus"

interface ProfileStatus {
  requiresContactDetails: boolean
  isMissingDetails: boolean
  isConfirmationDue: boolean
}

const getBlockingTitle = ({
  requiresContactDetails,
  isConfirmationDue,
}: Omit<ProfileStatus, "isMissingDetails">) => {
  if (isConfirmationDue) {
    return "Are your details still correct?"
  }

  if (requiresContactDetails) {
    return "Welcome to Isomer Studio! Tell us more about yourself."
  }

  return "Welcome to Studio! Tell us about yourself."
}

const getSubmitLabel = ({
  requiresContactDetails,
  isMissingDetails,
  isConfirmationDue,
}: ProfileStatus) => {
  if (isConfirmationDue) {
    return "Confirm details"
  }

  if (isMissingDetails && requiresContactDetails) {
    return "Start editing"
  }

  return "Save changes"
}

export const EditProfileModal = () => {
  const toast = useToast(BRIEF_TOAST_SETTINGS)
  const utils = trpc.useUtils()

  const isOpen = useAtomValue(updateProfileModalOpenAtom)
  const setIsOpen = useSetAtom(updateProfileModalOpenAtom)

  const { me, requiresContactDetails, isMissingDetails, isConfirmationDue } =
    useProfileDetailsStatus()
  const isBlocking = isMissingDetails || isConfirmationDue

  useEffect(() => {
    if (isBlocking) {
      setIsOpen(true)
    }
  }, [isBlocking, setIsOpen])

  const { mutate: updateDetails, isPending } =
    trpc.user.updateDetails.useMutation({
      onSuccess: () => {
        void utils.me.get.invalidate()
        // The collaborators table shows phone numbers to core Isomer admins
        void utils.user.list.invalidate()
        toast({
          status: "success",
          title: "Profile updated",
          description: "Your profile has been updated successfully",
        })
        handleClose()
      },
      onError: (error) => {
        toast({
          status: "error",
          title: "Failed to update profile",
          description: error.message,
        })
        reset()
      },
    })

  // The schema rejects `[]` and blank designations, so these defaults make the
  // fields required; `undefined` leaves them out of the request entirely
  const defaultValues = useMemo(
    () => ({
      name: me.name,
      phone: me.phone,
      jobFunctions: requiresContactDetails
        ? // A code outside the list has no checkbox to clear it, and would
          // fail validation with no way out of a blocking modal
          me.jobFunctions.filter(isKnownJobFunction)
        : undefined,
      designation: requiresContactDetails ? (me.designation ?? "") : undefined,
    }),
    [me, requiresContactDetails],
  )

  const {
    register,
    control,
    reset,
    handleSubmit,
    formState: { isDirty, errors },
  } = useZodForm({
    schema: updateUserDetailsInputSchema,
    defaultValues,
    mode: "onChange",
    reValidateMode: "onChange",
  })

  // Reset form when user data changes
  useEffect(() => {
    reset(defaultValues)
  }, [defaultValues, reset])

  const handleClose = useCallback(() => {
    reset()
    setIsOpen(false)
  }, [reset, setIsOpen])

  const onSubmit = handleSubmit((data) => {
    // The server replaces the whole list, so an unchanged selection is left
    // out to keep the codes that have no checkbox
    const isJobFunctionsUnchanged =
      xor(data.jobFunctions, defaultValues.jobFunctions).length === 0

    updateDetails(isJobFunctionsUnchanged ? omit(data, "jobFunctions") : data, {
      onSuccess: () => reset(data),
    })
  })

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      closeOnEsc={!isBlocking}
      closeOnOverlayClick={!isBlocking}
    >
      <ModalOverlay>
        <ModalContent>
          {isBlocking ? (
            <ModalHeader mr="3.5rem">
              {getBlockingTitle({ requiresContactDetails, isConfirmationDue })}
            </ModalHeader>
          ) : (
            <>
              <ModalHeader mr="3.5rem">Edit profile</ModalHeader>
              <ModalCloseButton size="lg" />
            </>
          )}
          <ModalBody>
            <VStack gap="1rem" width="100%">
              <FormControl isRequired isInvalid={!!errors.name}>
                <FormLabel description="Used to address you on support channels">
                  Your full name
                </FormLabel>
                <Input
                  noOfLines={1}
                  maxLength={256} // arbitrary limit
                  {...register("name")}
                />
                {errors.name && (
                  <FormErrorMessage>{errors.name.message}</FormErrorMessage>
                )}
              </FormControl>
              <FormControl isRequired isInvalid={!!errors.phone}>
                <FormLabel
                  description={
                    requiresContactDetails
                      ? "Used to contact you in an emergency"
                      : undefined
                  }
                >
                  Your phone number
                </FormLabel>
                <Controller
                  control={control}
                  name="phone"
                  render={({ field: { onChange, value, ...field } }) => (
                    <PhoneNumberInput
                      allowInternational={false}
                      defaultCountry="SG"
                      value={value}
                      onChange={onChange}
                      {...field}
                    />
                  )}
                />
                {errors.phone && (
                  <FormErrorMessage>{errors.phone.message}</FormErrorMessage>
                )}
              </FormControl>
              {requiresContactDetails && (
                <>
                  {/* A fieldset labels the group; FormControl would
                      otherwise give every checkbox the same id */}
                  <FormControl
                    as="fieldset"
                    isRequired
                    isInvalid={!!errors.jobFunctions}
                  >
                    <FormLabel as="legend" description="Select all that apply">
                      Your job function
                    </FormLabel>
                    <Controller
                      control={control}
                      name="jobFunctions"
                      render={({ field: { value, onChange } }) => (
                        <CheckboxGroup value={value} onChange={onChange}>
                          <VStack align="start" gap="0.5rem">
                            {Object.values(JobFunction).map((jobFunction) => (
                              <Checkbox
                                key={jobFunction}
                                id={`job-function-${jobFunction}`}
                                value={jobFunction}
                                // The group is required, not each option
                                isRequired={false}
                              >
                                {JOB_FUNCTION_OPTION_LABELS[jobFunction]}
                              </Checkbox>
                            ))}
                          </VStack>
                        </CheckboxGroup>
                      )}
                    />
                    {errors.jobFunctions && (
                      <FormErrorMessage>
                        {errors.jobFunctions.message}
                      </FormErrorMessage>
                    )}
                  </FormControl>
                  <FormControl isRequired isInvalid={!!errors.designation}>
                    <FormLabel description="Examples: CIO, Teacher, Senior Manager (Digital Comms)">
                      Your designation
                    </FormLabel>
                    <Input
                      noOfLines={1}
                      maxLength={256} // arbitrary limit
                      {...register("designation")}
                    />
                    {errors.designation && (
                      <FormErrorMessage>
                        {errors.designation.message}
                      </FormErrorMessage>
                    )}
                  </FormControl>
                </>
              )}
            </VStack>
          </ModalBody>
          <ModalFooter>
            <Button
              variant="solid"
              onClick={onSubmit}
              // Confirming unchanged details is the point of the yearly prompt
              isDisabled={
                (!isDirty && !isConfirmationDue) ||
                Object.keys(errors).length > 0
              }
              isLoading={isPending}
            >
              {getSubmitLabel({
                requiresContactDetails,
                isMissingDetails,
                isConfirmationDue,
              })}
            </Button>
          </ModalFooter>
        </ModalContent>
      </ModalOverlay>
    </Modal>
  )
}
