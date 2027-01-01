import {
  Button,
  CheckboxGroup,
  FormControl,
  Input,
  Link,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Text,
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
import { useCallback, useEffect, useMemo } from "react"
import { Controller } from "react-hook-form"
import { ISOMER_SUPPORT_EMAIL, ISOMER_SUPPORT_LINK } from "~/constants/misc"
import { BRIEF_TOAST_SETTINGS } from "~/constants/toast"
import { useMe } from "~/features/me/api"
import { useZodForm } from "~/lib/form"
import {
  JobFunction,
  MAX_DESIGNATION_LENGTH,
  updateUserDetailsInputSchema,
} from "~/schemas/user"
import { trpc } from "~/utils/trpc"

import { updateProfileModalOpenAtom } from "../../atoms"
import { isKnownJobFunction, JOB_FUNCTION_OPTION_LABELS } from "../../constants"
import { useProfileDetailsStatus } from "../../useProfileDetailsStatus"

interface ProfileStatus {
  // Onboarded users already have a name and phone, so they are not new
  isOnboarded: boolean
  requiresContactDetails: boolean
  isMissingDetails: boolean
  isConfirmationDue: boolean
}

const getBlockingTitle = ({
  isOnboarded,
  requiresContactDetails,
  isConfirmationDue,
}: Omit<ProfileStatus, "isMissingDetails">) => {
  if (isConfirmationDue) {
    return "Are your details still correct?"
  }

  if (!requiresContactDetails) {
    return "Welcome to Studio! Tell us about yourself."
  }

  return isOnboarded
    ? "We need a few more details"
    : "Welcome to Isomer Studio! Tell us more about yourself."
}

const getBlockingDescription = ({
  requiresContactDetails,
  isConfirmationDue,
}: Pick<ProfileStatus, "requiresContactDetails" | "isConfirmationDue">) => {
  if (isConfirmationDue) {
    return "It’s been a year since you last confirmed these. If nothing has changed, select Confirm details."
  }

  if (requiresContactDetails) {
    return "We use these details to reach the right people quickly in an emergency."
  }

  return undefined
}

const getSubmitLabel = ({
  isOnboarded,
  requiresContactDetails,
  isMissingDetails,
  isConfirmationDue,
}: ProfileStatus) => {
  if (isConfirmationDue) {
    return "Confirm details"
  }

  if (isMissingDetails && requiresContactDetails) {
    return isOnboarded ? "Save details" : "Start editing"
  }

  return "Save changes"
}

export const EditProfileModal = () => {
  const toast = useToast(BRIEF_TOAST_SETTINGS)
  const utils = trpc.useUtils()

  const isOpen = useAtomValue(updateProfileModalOpenAtom)
  const setIsOpen = useSetAtom(updateProfileModalOpenAtom)

  const { logout } = useMe()
  const {
    me,
    isOnboarded,
    requiresContactDetails,
    isMissingDetails,
    isConfirmationDue,
  } = useProfileDetailsStatus()
  const isBlocking = isMissingDetails || isConfirmationDue
  const blockingDescription = getBlockingDescription({
    requiresContactDetails,
    isConfirmationDue,
  })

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
        toast(
          isConfirmationDue
            ? {
                status: "success",
                title: "Details confirmed",
                description: "Thanks for keeping your details up to date.",
              }
            : {
                status: "success",
                title: "Profile updated",
                description: "Your profile has been updated successfully",
              },
        )
        handleClose()
      },
      // Keep what the user typed so they can try again
      onError: (error) => {
        toast({
          status: "error",
          title: "Failed to update profile",
          description: error.message,
        })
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
    formState: { isDirty, isValid, errors },
  } = useZodForm({
    schema: updateUserDetailsInputSchema,
    defaultValues,
    mode: "onChange",
    reValidateMode: "onChange",
  })

  // Reset form when user data changes, keeping anything the user has typed:
  // the contact fields appear only after the Isomer admin check returns
  useEffect(() => {
    reset(defaultValues, { keepDirtyValues: true })
  }, [defaultValues, reset])

  const handleClose = useCallback(() => {
    reset()
    setIsOpen(false)
  }, [reset, setIsOpen])

  const onSubmit = handleSubmit((data) => {
    updateDetails(data, {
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
        <ModalContent as="form" onSubmit={onSubmit}>
          {isBlocking ? (
            <ModalHeader mr="3.5rem">
              {getBlockingTitle({
                isOnboarded,
                requiresContactDetails,
                isConfirmationDue,
              })}
            </ModalHeader>
          ) : (
            <>
              <ModalHeader mr="3.5rem">Edit profile</ModalHeader>
              <ModalCloseButton size="lg" />
            </>
          )}
          <ModalBody>
            <VStack gap="1rem" width="100%">
              {isBlocking && blockingDescription && (
                <Text textStyle="body-2" alignSelf="start">
                  {blockingDescription}
                </Text>
              )}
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
                    <FormLabel
                      as="legend"
                      description="We alert you based on this. Select all that apply."
                    >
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
                      maxLength={MAX_DESIGNATION_LENGTH}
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
              {/* The modal cannot be closed, so leave a way out */}
              {isBlocking && (
                <Text textStyle="caption-2" alignSelf="start">
                  Can’t complete this? Contact{" "}
                  <Link href={ISOMER_SUPPORT_LINK}>{ISOMER_SUPPORT_EMAIL}</Link>
                  .
                </Text>
              )}
            </VStack>
          </ModalBody>
          <ModalFooter gap="1rem">
            {isBlocking && (
              <Button
                variant="clear"
                colorScheme="neutral"
                onClick={() => logout()}
              >
                Sign out
              </Button>
            )}
            <Button
              type="submit"
              variant="solid"
              // Confirming unchanged details is the point of the yearly prompt
              isDisabled={(!isDirty && !isConfirmationDue) || !isValid}
              isLoading={isPending}
            >
              {getSubmitLabel({
                isOnboarded,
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
